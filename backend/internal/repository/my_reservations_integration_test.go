package repository

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

// Called from TestCheckInIntegration, which prepares the disposable database.
func testMyReservations(t *testing.T, pool *pgxpool.Pool, owner, other string) {
	ctx := context.Background()
	store := New(pool)
	var resource string
	err := pool.QueryRow(ctx, "INSERT INTO public.resources(name,type,floor) VALUES('Cancel desk','DESK',3) RETURNING id").Scan(&resource)
	if err != nil {
		t.Fatal(err)
	}
	start := time.Now().Add(48 * time.Hour).Truncate(time.Second)
	end := start.Add(time.Hour)
	book := func(user string) (string, error) {
		var id string
		err := pool.QueryRow(ctx, "INSERT INTO public.reservations(user_id,resource_id,starts_at,ends_at,status,confirmed_at,check_in_code) VALUES($1,$2,$3,$4,'CONFIRMED',NOW(),'7781') RETURNING id",
			user, resource, start, end).Scan(&id)
		return id, err
	}
	id, err := book(owner)
	if err != nil {
		t.Fatal(err)
	}

	// The list contains the resource and belongs to the owner only.
	mine, err := store.ListMyReservations(ctx, owner)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for i, item := range mine {
		if item.Reservation.UserID != owner {
			t.Fatalf("foreign reservation in list: %#v", item)
		}
		if i > 0 && item.Reservation.StartsAt.After(mine[i-1].Reservation.StartsAt) {
			t.Fatal("list is not ordered by newest start first")
		}
		if item.Reservation.ID == id {
			found = item.Resource.Name == "Cancel desk" && item.Resource.Floor != nil && *item.Resource.Floor == 3
		}
	}
	if !found {
		t.Fatalf("new reservation with resource missing from list: %#v", mine)
	}

	// Another user can neither cancel it nor book the same slot.
	if _, err = store.CancelReservation(ctx, id, other); !errors.Is(err, ErrNotFound) {
		t.Fatalf("foreign cancel: %v", err)
	}
	if _, err = book(other); err == nil {
		t.Fatal("overlapping booking succeeded before cancellation")
	}

	// Of two concurrent cancellations exactly one succeeds.
	var wg sync.WaitGroup
	results := make(chan error, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, e := store.CancelReservation(ctx, id, owner)
			results <- e
		}()
	}
	wg.Wait()
	close(results)
	succeeded, rejected := 0, 0
	for e := range results {
		switch {
		case e == nil:
			succeeded++
		case errors.Is(e, ErrCancelNotAllowed):
			rejected++
		default:
			t.Fatalf("unexpected cancel error: %v", e)
		}
	}
	if succeeded != 1 || rejected != 1 {
		t.Fatalf("concurrent cancel: %d succeeded, %d rejected", succeeded, rejected)
	}
	saved, err := store.GetReservation(ctx, id)
	if err != nil || saved.Status != models.ReservationCancelled || saved.CheckInCode != nil {
		t.Fatalf("status and PIN after cancel: %#v %v", saved, err)
	}

	// The slot is free again, and the history row is kept.
	otherID, err := book(other)
	if err != nil {
		t.Fatalf("slot not released after cancellation: %v", err)
	}

	// A confirmed reservation that already ended cannot be cancelled; the
	// no-show worker decides its final status.
	var endedID string
	err = pool.QueryRow(ctx, "INSERT INTO public.reservations(user_id,resource_id,starts_at,ends_at,status,confirmed_at) VALUES($1,$2,NOW()-interval '10 minutes',NOW()-interval '5 minutes','CONFIRMED',NOW()) RETURNING id",
		owner, resource).Scan(&endedID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.CancelReservation(ctx, endedID, owner); !errors.Is(err, ErrCancelNotAllowed) {
		t.Fatalf("cancel of ended reservation: %v", err)
	}

	// Checked-in, expired and completed reservations cannot be cancelled.
	for _, status := range []string{"CHECKED_IN", "EXPIRED", "COMPLETED"} {
		checkedIn := any(nil)
		if status != "EXPIRED" {
			checkedIn = time.Now()
		}
		if _, err = pool.Exec(ctx, "UPDATE public.reservations SET status=$2, checked_in_at=$3 WHERE id=$1", otherID, status, checkedIn); err != nil {
			t.Fatal(err)
		}
		if _, err = store.CancelReservation(ctx, otherID, other); !errors.Is(err, ErrCancelNotAllowed) {
			t.Fatalf("cancel of %s: %v", status, err)
		}
	}
}

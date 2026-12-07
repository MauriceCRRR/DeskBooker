package repository

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

// Called from TestCheckInIntegration, which prepares the disposable database.
func testColleagueSearch(t *testing.T, pool *pgxpool.Pool) {
	ctx := context.Background()
	store := New(pool)
	user := func(first, last, email, status string) string {
		var id string
		err := pool.QueryRow(ctx, "INSERT INTO public.users(email,password_hash,first_name,last_name,department,status) VALUES($1,'hash',$2,$3,'Razvoj',$4) RETURNING id",
			email, first, last, status).Scan(&id)
		if err != nil {
			t.Fatal(err)
		}
		return id
	}
	resource := func(name, kind string) string {
		var id string
		if err := pool.QueryRow(ctx, "INSERT INTO public.resources(name,type,floor) VALUES($1,$2,2) RETURNING id", name, kind).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	dayStart := time.Now().Add(72 * time.Hour).Truncate(24 * time.Hour)
	dayEnd := dayStart.Add(24 * time.Hour)
	book := func(userID, resourceID, status string, start time.Time) {
		_, err := pool.Exec(ctx, "INSERT INTO public.reservations(user_id,resource_id,starts_at,ends_at,status,checked_in_at) VALUES($1,$2,$3,$4,$5,CASE WHEN $5='CHECKED_IN' THEN NOW() END)",
			userID, resourceID, start, start.Add(2*time.Hour), status)
		if err != nil {
			t.Fatal(err)
		}
	}
	zala := user("Zala", "Iskalnik", "zala.iskalnik@example.test", "active")
	user("Žiga", "Iskalnik", "ziga.iskalnik@example.test", "active")
	former := user("Zoran", "Iskalnik", "zoran.iskalnik@example.test", "inactive")
	user("Sto%", "Odstotkov", "odstotek@example.test", "active")
	desk, room, parking := resource("Colleague desk", "DESK"), resource("Colleague room", "MEETING_ROOM"), resource("Colleague parking", "PARKING_SPOT")
	otherDesk := resource("Colleague desk 2", "DESK")

	book(zala, desk, "CONFIRMED", dayStart.Add(8*time.Hour))
	book(zala, room, "CHECKED_IN", dayStart.Add(11*time.Hour))
	book(zala, parking, "CONFIRMED", dayStart.Add(8*time.Hour))     // parking is not shown
	book(zala, otherDesk, "CANCELLED", dayStart.Add(14*time.Hour))  // cancelled is not shown
	book(zala, otherDesk, "CONFIRMED", dayStart.Add(-20*time.Hour)) // previous day is not shown
	book(former, otherDesk, "CONFIRMED", dayStart.Add(8*time.Hour)) // inactive user is not found

	found, err := store.FindColleagues(ctx, "iskalnik", dayStart, dayEnd)
	if err != nil {
		t.Fatal(err)
	}
	if len(found) != 2 || found[0].FirstName != "Zala" || found[1].FirstName != "Žiga" {
		t.Fatalf("expected active Zala and Žiga ordered by name: %#v", found)
	}
	locations := found[0].Locations
	if len(locations) != 2 || locations[0].ResourceName != "Colleague desk" || locations[1].ResourceName != "Colleague room" ||
		locations[0].ResourceType != models.ResourceDesk || locations[0].Floor == nil || *locations[0].Floor != 2 {
		t.Fatalf("Zala's locations for the day: %#v", locations)
	}
	if found[1].Locations == nil || len(found[1].Locations) != 0 {
		t.Fatalf("Žiga has no booking and must have an empty list: %#v", found[1].Locations)
	}
	raw, _ := json.Marshal(found)
	for _, private := range []string{"example.test", zala, "hash", "password"} {
		if strings.Contains(string(raw), private) {
			t.Fatalf("private data %q in %s", private, raw)
		}
	}

	// Matching: first name, full name, case-insensitive; wildcards are literal.
	for query, want := range map[string]int{"zala": 1, "ZALA ISK": 1, "nihče": 0, "%": 1, "_": 0, "o%": 1} {
		result, err := store.FindColleagues(ctx, query, dayStart, dayEnd)
		if err != nil || len(result) != want {
			t.Fatalf("query %q: %d results, want %d (%v)", query, len(result), want, err)
		}
	}
}

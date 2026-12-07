// Package repository also lists and cancels a user's own reservations.
package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

// ErrCancelNotAllowed means the reservation is no longer active or has already ended.
var ErrCancelNotAllowed = errors.New("reservation cannot be cancelled")

// ListMyReservations returns all reservations of one user with their resource,
// newest start first. It uses the index reservations_user_starts_at_idx.
func (s *Store) ListMyReservations(ctx context.Context, userID string) ([]models.MyReservation, error) {
	rows, err := s.db.Query(ctx,
		"SELECT b.id, b.user_id, b.resource_id, b.starts_at, b.ends_at, b.status, b.confirmed_at, b.created_at, b.checked_in_at, "+
			"r.name, r.type, r.floor "+
			"FROM public.reservations b JOIN public.resources r ON r.id = b.resource_id "+
			"WHERE b.user_id = $1 ORDER BY b.starts_at DESC, b.id", userID)
	if err != nil {
		return nil, fmt.Errorf("list my reservations: %w", err)
	}
	defer rows.Close()
	result := make([]models.MyReservation, 0)
	for rows.Next() {
		var item models.MyReservation
		var confirmed, checkedIn sql.NullTime
		var floor sql.NullInt32
		b, r := &item.Reservation, &item.Resource
		if err := rows.Scan(&b.ID, &b.UserID, &b.ResourceID, &b.StartsAt, &b.EndsAt, &b.Status,
			&confirmed, &b.CreatedAt, &checkedIn, &r.Name, &r.Type, &floor); err != nil {
			return nil, fmt.Errorf("scan my reservation: %w", err)
		}
		if confirmed.Valid {
			b.ConfirmedAt = &confirmed.Time
		}
		if checkedIn.Valid {
			b.CheckedInAt = &checkedIn.Time
		}
		if floor.Valid {
			n := int(floor.Int32)
			r.Floor = &n
		}
		r.ID = b.ResourceID
		result = append(result, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate my reservations: %w", err)
	}
	return result, nil
}

// CancelReservation cancels the user's own PENDING or CONFIRMED reservation
// that has not ended yet. The single UPDATE is atomic: of two concurrent
// cancellations only one matches. A cancelled reservation no longer blocks the
// time slot, because the exclusion constraint covers only PENDING, CONFIRMED
// and CHECKED_IN. The check-in PIN is cleared so it can be issued again.
func (s *Store) CancelReservation(ctx context.Context, id, userID string) (models.Reservation, error) {
	saved, err := scanReservation(s.db.QueryRow(ctx,
		"UPDATE public.reservations SET status='CANCELLED', check_in_code=NULL "+
			"WHERE id=$1 AND user_id=$2 AND status IN ('PENDING','CONFIRMED') AND ends_at > NOW() RETURNING "+reservationColumns,
		id, userID))
	if err == nil {
		return saved, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return models.Reservation{}, fmt.Errorf("cancel reservation: %w", err)
	}
	// Nothing was updated: either the reservation is not the user's (or does
	// not exist), or its status or end time does not allow cancellation.
	var exists bool
	err = s.db.QueryRow(ctx,
		"SELECT EXISTS(SELECT 1 FROM public.reservations WHERE id=$1 AND user_id=$2)", id, userID).Scan(&exists)
	if err != nil {
		return models.Reservation{}, fmt.Errorf("find reservation to cancel: %w", err)
	}
	if !exists {
		return models.Reservation{}, pgx.ErrNoRows
	}
	return models.Reservation{}, ErrCancelNotAllowed
}

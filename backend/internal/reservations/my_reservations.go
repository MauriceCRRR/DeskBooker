// Package reservations also serves the signed-in user's reservation list and cancellation.
package reservations

import (
	"context"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
	"github.com/nik003kk/DeskBooker/backend/internal/repository"
)

// MyReservationsStore loads the reservations of one user.
type MyReservationsStore interface {
	ListMyReservations(context.Context, string) ([]models.MyReservation, error)
}

// ListHandler returns the reservations of the signed-in user (US-10).
func ListHandler(store MyReservationsStore) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		userID := c.GetString("auth_user_id")
		if userID == "" {
			fail(c, 401, "unauthorized", "Authentication required")
			return
		}
		items, err := store.ListMyReservations(c.Request.Context(), userID)
		if err != nil {
			fail(c, 500, "reservations_failed", "Could not load reservations")
			return
		}
		result := make([]models.MyReservationDTO, 0, len(items))
		for _, item := range items {
			result = append(result, item.Public())
		}
		c.JSON(http.StatusOK, gin.H{"reservations": result})
	}
}

// CancelStore cancels one reservation owned by the given user.
type CancelStore interface {
	CancelReservation(context.Context, string, string) (models.Reservation, error)
}

// CancelHandler cancels the user's own reservation. Another user's
// reservation looks the same as a missing one (404).
func CancelHandler(store CancelStore) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		userID := c.GetString("auth_user_id")
		if userID == "" {
			fail(c, 401, "unauthorized", "Authentication required")
			return
		}
		if !validUUID(c.Param("id")) {
			fail(c, 400, "invalid_reservation", "Invalid reservation ID")
			return
		}
		saved, err := store.CancelReservation(c.Request.Context(), c.Param("id"), userID)
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			fail(c, 404, "reservation_not_found", "Reservation not found")
		case errors.Is(err, repository.ErrCancelNotAllowed):
			fail(c, 409, "cancel_not_allowed", "Rezervacije v tem stanju ni mogoče preklicati")
		case err != nil:
			fail(c, 500, "cancel_failed", "Could not cancel reservation")
		default:
			c.JSON(http.StatusOK, gin.H{"reservation": saved.Public()})
		}
	}
}

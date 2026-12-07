package reservations

import (
	"context"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
	"github.com/nik003kk/DeskBooker/backend/internal/repository"
)

// Resources finds the desk and the free parking spots (repository.Store).
type Resources interface {
	GetResource(context.Context, string) (models.Resource, error)
	SearchResources(context.Context, models.ResourceSearch) ([]models.Resource, error)
}

// WithParkingHandler books the user's desk and then, for the same user and
// the same time, the first free parking spot (US-13). The desk booking stands
// even when no parking spot can be booked; parking.status says what happened:
// BOOKED, FULL (no free spot) or FAILED (unexpected error).
func WithParkingHandler(booking Creator, resources Resources) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		userID := c.GetString("auth_user_id")
		if userID == "" {
			fail(c, 401, "unauthorized", "Authentication required")
			return
		}
		req, ok := readCreateRequest(c)
		if !ok {
			return
		}
		ctx := c.Request.Context()
		desk, err := resources.GetResource(ctx, req.ResourceID)
		if errors.Is(err, pgx.ErrNoRows) {
			fail(c, 404, "resource_not_found", "Resource not found")
			return
		}
		if err != nil {
			fail(c, 500, "reservation_failed", "Could not create reservation")
			return
		}
		if desk.Type != models.ResourceDesk {
			fail(c, 400, "not_a_desk", "Parking can only be added to a desk reservation")
			return
		}
		input := models.CreateReservationInput{UserID: userID, ResourceID: desk.ID, StartsAt: req.StartsAt, EndsAt: req.EndsAt}
		saved, err := booking.CreateConfirmedReservation(ctx, input)
		if err != nil {
			writeBookingError(c, err)
			return
		}
		response := gin.H{"reservation": saved.Public(), "parking": bookParking(ctx, booking, resources, input)}
		if saved.CheckInCode != nil {
			response["check_in_pin"] = *saved.CheckInCode
		}
		c.JSON(http.StatusCreated, response)
	}
}

// bookParking tries the free spots in name order. A spot taken in the
// meantime (exclusion conflict) or deactivated is skipped.
func bookParking(ctx context.Context, booking Creator, resources Resources, desk models.CreateReservationInput) gin.H {
	kind := models.ResourceParkingSpot
	spots, err := resources.SearchResources(ctx, models.ResourceSearch{Type: &kind, StartsAt: &desk.StartsAt, EndsAt: &desk.EndsAt})
	if err != nil {
		return gin.H{"status": "FAILED"}
	}
	for _, spot := range spots {
		input := desk
		input.ResourceID = spot.ID
		saved, err := booking.CreateConfirmedReservation(ctx, input)
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23P01" || errors.Is(err, repository.ErrResourceUnavailable) {
			continue
		}
		if err != nil {
			return gin.H{"status": "FAILED"}
		}
		parking := gin.H{
			"status":      "BOOKED",
			"reservation": saved.Public(),
			"resource":    models.ReservationResourceDTO{ID: spot.ID, Name: spot.Name, Type: spot.Type, Floor: spot.Floor},
		}
		if saved.CheckInCode != nil {
			parking["check_in_pin"] = *saved.CheckInCode
		}
		return parking
	}
	return gin.H{"status": "FULL"}
}

// Package reservations handles authenticated reservation lifecycle requests.
package reservations

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
	"github.com/nik003kk/DeskBooker/backend/internal/repository"
)

type Creator interface {
	CreateConfirmedReservation(context.Context, models.CreateReservationInput) (models.Reservation, error)
}
type createRequest struct {
	ResourceID string    `json:"resource_id"`
	StartsAt   time.Time `json:"starts_at"`
	EndsAt     time.Time `json:"ends_at"`
}

func fail(c *gin.Context, status int, code, message string) {
	c.JSON(status, gin.H{"error": gin.H{"code": code, "message": message}})
}

// CreateHandler derives the user from a verified JWT, never from JSON.
// Timestamps are RFC3339 with explicit offsets; database enforces nonoverlap.
func CreateHandler(store Creator) gin.HandlerFunc {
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
		saved, err := store.CreateConfirmedReservation(c.Request.Context(), models.CreateReservationInput{
			UserID: userID, ResourceID: req.ResourceID, StartsAt: req.StartsAt, EndsAt: req.EndsAt,
		})
		if err != nil {
			writeBookingError(c, err)
			return
		}
		// PIN is returned only on initial creation, never in list DTOs.
		response := gin.H{"reservation": saved.Public()}
		if saved.CheckInCode != nil {
			response["check_in_pin"] = *saved.CheckInCode
		}
		c.JSON(http.StatusCreated, response)
	}
}

// readCreateRequest reads {resource_id, starts_at, ends_at} and writes the
// error response itself when the request is not valid.
func readCreateRequest(c *gin.Context) (createRequest, bool) {
	var req createRequest
	media, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || media != "application/json" {
		fail(c, 415, "unsupported_media_type", "Expected application/json")
		return req, false
	}
	dec := json.NewDecoder(io.LimitReader(c.Request.Body, 8193))
	dec.DisallowUnknownFields()
	if err = dec.Decode(&req); err != nil {
		fail(c, 400, "invalid_json", "Invalid reservation JSON")
		return req, false
	}
	var extra any
	if err = dec.Decode(&extra); !errors.Is(err, io.EOF) {
		fail(c, 400, "invalid_json", "Only one JSON object allowed")
		return req, false
	}
	if !validUUID(req.ResourceID) || ValidateWindow(time.Now(), req.StartsAt, req.EndsAt) != nil {
		fail(c, 400, "invalid_reservation", "Invalid resource or time interval")
		return req, false
	}
	return req, true
}

// writeBookingError maps a failed booking to the API error response.
func writeBookingError(c *gin.Context, err error) {
	var pgErr *pgconn.PgError
	switch {
	case errors.As(err, &pgErr) && pgErr.Code == "23P01":
		fail(c, 409, "reservation_conflict", "The selected time is already booked")
	case errors.As(err, &pgErr) && pgErr.Code == "23503":
		fail(c, 404, "resource_not_found", "Resource or user no longer exists")
	case errors.Is(err, pgx.ErrNoRows):
		fail(c, 404, "resource_not_found", "Resource not found")
	case errors.Is(err, repository.ErrResourceUnavailable):
		fail(c, 409, "resource_unavailable", "Resource is not active")
	default:
		fail(c, 500, "reservation_failed", "Could not create reservation")
	}
}

func validUUID(id string) bool {
	if len(id) != 36 {
		return false
	}
	for i, r := range id {
		switch i {
		case 8, 13, 18, 23:
			if r != '-' {
				return false
			}
		default:
			if !(r >= '0' && r <= '9' || r >= 'a' && r <= 'f' || r >= 'A' && r <= 'F') {
				return false
			}
		}
	}
	return true
}

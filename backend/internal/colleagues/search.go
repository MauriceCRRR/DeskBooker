// Package colleagues lets an employee find where a colleague is booked (US-11).
package colleagues

import (
	"context"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

const (
	minNameLength = 2
	maxNameLength = 50
	maxDaysAhead  = 30
)

type Store interface {
	FindColleagues(context.Context, string, time.Time, time.Time) ([]models.Colleague, error)
}

func fail(c *gin.Context, status int, code, message string) {
	c.JSON(status, gin.H{"error": gin.H{"code": code, "message": message}})
}

// dayBounds returns the start and end of an office day in Europe/Ljubljana.
// Only today and the next 30 days are allowed, so past bookings stay private.
func dayBounds(date string, now time.Time) (time.Time, time.Time, bool) {
	office, err := time.LoadLocation("Europe/Ljubljana")
	if err != nil {
		return time.Time{}, time.Time{}, false
	}
	start, err := time.ParseInLocation("2006-01-02", date, office)
	if err != nil {
		return time.Time{}, time.Time{}, false
	}
	local := now.In(office)
	today := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, office)
	if start.Before(today) || start.After(today.AddDate(0, 0, maxDaysAhead)) {
		return time.Time{}, time.Time{}, false
	}
	return start, start.AddDate(0, 0, 1), true
}

// SearchHandler takes the clock as a parameter so date limits are testable.
func SearchHandler(store Store, now func() time.Time) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		if c.GetString("auth_user_id") == "" {
			fail(c, 401, "unauthorized", "Authentication required")
			return
		}
		name := strings.TrimSpace(c.Query("name"))
		if length := utf8.RuneCountInString(name); length < minNameLength || length > maxNameLength {
			fail(c, 400, "invalid_name", "Vnesi od 2 do 50 znakov imena ali priimka")
			return
		}
		date := c.Query("date")
		dayStart, dayEnd, ok := dayBounds(date, now())
		if !ok {
			fail(c, 400, "invalid_date", "Datum mora biti med danes in 30 dni naprej (YYYY-MM-DD)")
			return
		}
		found, err := store.FindColleagues(c.Request.Context(), name, dayStart, dayEnd)
		if err != nil {
			fail(c, 500, "colleague_search_failed", "Could not search colleagues")
			return
		}
		c.JSON(http.StatusOK, gin.H{"date": date, "colleagues": found})
	}
}

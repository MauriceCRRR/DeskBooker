package colleagues

import (
	"context"
	"errors"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

type fakeStore struct {
	calls      int
	name       string
	start, end time.Time
	err        error
}

func (s *fakeStore) FindColleagues(_ context.Context, name string, start, end time.Time) ([]models.Colleague, error) {
	s.calls++
	s.name, s.start, s.end = name, start, end
	if s.err != nil {
		return nil, s.err
	}
	floor := 2
	return []models.Colleague{
		{FirstName: "Ana", LastName: "Novak", Locations: []models.ColleagueLocation{{
			ResourceName: "Miza B12", ResourceType: models.ResourceDesk, Floor: &floor,
			StartsAt: start.Add(8 * time.Hour), EndsAt: start.Add(16 * time.Hour)}}},
		{FirstName: "Bojan", LastName: "Novak", Locations: []models.ColleagueLocation{}},
	}, nil
}

// The fixed clock is Wednesday 9 December 2026, 10:00 in Ljubljana (UTC+1).
var testNow = time.Date(2026, 12, 9, 9, 0, 0, 0, time.UTC)

func search(store Store, name, date string, authenticated bool) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/colleagues", func(c *gin.Context) {
		if authenticated {
			c.Set("auth_user_id", "me")
		}
	}, SearchHandler(store, func() time.Time { return testNow }))
	query := url.Values{"name": {name}, "date": {date}}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest("GET", "/colleagues?"+query.Encode(), nil))
	return response
}

func TestSearchReturnsLocationsForTheOfficeDay(t *testing.T) {
	store := &fakeStore{}
	response := search(store, "  novak ", "2026-12-09", true)
	body := response.Body.String()
	if response.Code != 200 || store.name != "novak" {
		t.Fatalf("%d %s (name %q)", response.Code, body, store.name)
	}
	// Midnight in Ljubljana in winter is 23:00 UTC of the previous day.
	wantStart := time.Date(2026, 12, 8, 23, 0, 0, 0, time.UTC)
	if !store.start.Equal(wantStart) || !store.end.Equal(wantStart.Add(24*time.Hour)) {
		t.Fatalf("day bounds %s – %s", store.start, store.end)
	}
	for _, want := range []string{`"date":"2026-12-09"`, `"first_name":"Ana"`, `"resource_name":"Miza B12"`, `"floor":2`, `"locations":[]`} {
		if !strings.Contains(body, want) {
			t.Fatalf("missing %s in %s", want, body)
		}
	}
}

func TestSearchResponseHasNoPrivateFields(t *testing.T) {
	body := search(&fakeStore{}, "novak", "2026-12-09", true).Body.String()
	for _, private := range []string{"email", `"id"`, "user_id", "role", "check_in", "password"} {
		if strings.Contains(body, private) {
			t.Fatalf("private field %s in %s", private, body)
		}
	}
}

func TestSearchRejectsBadInputBeforeTheStore(t *testing.T) {
	store := &fakeStore{}
	if response := search(store, "novak", "2026-12-09", false); response.Code != 401 {
		t.Fatalf("anonymous search: %d", response.Code)
	}
	for _, tc := range []struct{ name, date, code string }{
		{"", "2026-12-09", "invalid_name"},
		{" n ", "2026-12-09", "invalid_name"},
		{strings.Repeat("a", 51), "2026-12-09", "invalid_name"},
		{"novak", "", "invalid_date"},
		{"novak", "09.12.2026", "invalid_date"},
		{"novak", "2026-12-08", "invalid_date"}, // yesterday: no browsing of history
		{"novak", "2027-01-09", "invalid_date"}, // 31 days ahead
	} {
		response := search(store, tc.name, tc.date, true)
		if response.Code != 400 || !strings.Contains(response.Body.String(), tc.code) {
			t.Fatalf("%q %q: %d %s", tc.name, tc.date, response.Code, response.Body.String())
		}
	}
	if store.calls != 0 {
		t.Fatalf("store called %d times", store.calls)
	}
}

func TestSearchAcceptsDateLimitsAndTwoLetterNames(t *testing.T) {
	for _, date := range []string{"2026-12-09", "2027-01-08"} { // today and today + 30
		if response := search(&fakeStore{}, "šč", date, true); response.Code != 200 {
			t.Fatalf("%s: %d %s", date, response.Code, response.Body.String())
		}
	}
}

func TestSearchHidesDatabaseErrors(t *testing.T) {
	response := search(&fakeStore{err: errors.New("sensitive database error")}, "novak", "2026-12-09", true)
	if response.Code != 500 || strings.Contains(response.Body.String(), "sensitive") {
		t.Fatalf("%d %s", response.Code, response.Body.String())
	}
}

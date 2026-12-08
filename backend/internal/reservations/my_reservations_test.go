package reservations

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
	"github.com/nik003kk/DeskBooker/backend/internal/repository"
)

type fakeMyReservations struct {
	user string
	err  error
}

func (s *fakeMyReservations) ListMyReservations(_ context.Context, user string) ([]models.MyReservation, error) {
	s.user = user
	if s.err != nil {
		return nil, s.err
	}
	pin, floor := "0042", 2
	start := time.Date(2030, 1, 10, 8, 0, 0, 0, time.UTC)
	return []models.MyReservation{{
		Reservation: models.Reservation{ID: resourceID, UserID: user, ResourceID: "desk", StartsAt: start,
			EndsAt: start.Add(time.Hour), Status: models.ReservationConfirmed, CheckInCode: &pin},
		Resource: models.Resource{ID: "desk", Name: "Miza B12", Type: models.ResourceDesk, Floor: &floor},
	}}, nil
}

type fakeCancel struct {
	calls    int
	id, user string
	err      error
}

func (s *fakeCancel) CancelReservation(_ context.Context, id, user string) (models.Reservation, error) {
	s.calls++
	s.id, s.user = id, user
	pin := "0042"
	return models.Reservation{ID: id, UserID: user, Status: models.ReservationCancelled, CheckInCode: &pin}, s.err
}

// myRequest runs one request against both handlers; "owner" comes from the
// (simulated) JWT middleware, never from the request itself.
func myRequest(list MyReservationsStore, cancel CancelStore, method, path string, authenticated bool) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(func(c *gin.Context) {
		if authenticated {
			c.Set("auth_user_id", "owner")
		}
	})
	router.GET("/reservations", ListHandler(list))
	router.POST("/reservations/:id/cancel", CancelHandler(cancel))
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(method, path, nil))
	return response
}

func TestListReturnsOwnReservationsWithResourceAndNoPIN(t *testing.T) {
	store := &fakeMyReservations{}
	response := myRequest(store, &fakeCancel{}, "GET", "/reservations", true)
	body := response.Body.String()
	if response.Code != 200 || store.user != "owner" {
		t.Fatalf("%d %s (user %q)", response.Code, body, store.user)
	}
	for _, want := range []string{`"name":"Miza B12"`, `"type":"DESK"`, `"floor":2`, `"status":"CONFIRMED"`} {
		if !strings.Contains(body, want) {
			t.Fatalf("missing %s in %s", want, body)
		}
	}
	if strings.Contains(body, "0042") || strings.Contains(body, "check_in") {
		t.Fatalf("PIN exposed: %s", body)
	}
}

func TestListRequiresLoginAndHidesDatabaseErrors(t *testing.T) {
	store := &fakeMyReservations{}
	if response := myRequest(store, &fakeCancel{}, "GET", "/reservations", false); response.Code != 401 || store.user != "" {
		t.Fatalf("anonymous list: %d", response.Code)
	}
	failing := &fakeMyReservations{err: errors.New("sensitive database error")}
	response := myRequest(failing, &fakeCancel{}, "GET", "/reservations", true)
	if response.Code != 500 || strings.Contains(response.Body.String(), "sensitive") {
		t.Fatalf("%d %s", response.Code, response.Body.String())
	}
}

func TestCancelUsesJWTUserAndReturnsCancelledWithoutPIN(t *testing.T) {
	store := &fakeCancel{}
	response := myRequest(&fakeMyReservations{}, store, "POST", "/reservations/"+resourceID+"/cancel", true)
	body := response.Body.String()
	if response.Code != 200 || store.id != resourceID || store.user != "owner" ||
		!strings.Contains(body, `"status":"CANCELLED"`) || strings.Contains(body, "0042") {
		t.Fatalf("%d %s", response.Code, body)
	}
}

func TestCancelRejectsBadRequestsBeforeTouchingTheStore(t *testing.T) {
	store := &fakeCancel{}
	if response := myRequest(&fakeMyReservations{}, store, "POST", "/reservations/"+resourceID+"/cancel", false); response.Code != 401 {
		t.Fatalf("anonymous cancel: %d", response.Code)
	}
	if response := myRequest(&fakeMyReservations{}, store, "POST", "/reservations/not-a-uuid/cancel", true); response.Code != 400 {
		t.Fatalf("invalid ID: %d", response.Code)
	}
	if store.calls != 0 {
		t.Fatalf("store called %d times", store.calls)
	}
}

func TestCancelMapsStoreErrors(t *testing.T) {
	for _, tc := range []struct {
		err    error
		status int
		code   string
	}{
		{pgx.ErrNoRows, 404, "reservation_not_found"},
		{repository.ErrCancelNotAllowed, 409, "cancel_not_allowed"},
		{errors.New("sensitive database error"), 500, "cancel_failed"},
	} {
		response := myRequest(&fakeMyReservations{}, &fakeCancel{err: tc.err}, "POST", "/reservations/"+resourceID+"/cancel", true)
		body := response.Body.String()
		if response.Code != tc.status || !strings.Contains(body, tc.code) || strings.Contains(body, "sensitive") {
			t.Fatalf("%v: %d %s", tc.err, response.Code, body)
		}
	}
}

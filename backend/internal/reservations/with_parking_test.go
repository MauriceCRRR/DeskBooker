package reservations

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/nik003kk/DeskBooker/backend/internal/models"
	"github.com/nik003kk/DeskBooker/backend/internal/repository"
)

const (
	deskID = "22222222-2222-4222-8222-222222222222"
	spotP1 = "33333333-3333-4333-8333-333333333333"
	spotP2 = "44444444-4444-4444-8444-444444444444"
)

// fakeParkingStore books in memory; errs[resourceID] makes that booking fail.
type fakeParkingStore struct {
	kind      models.ResourceType
	spots     []models.Resource
	searchErr error
	errs      map[string]error
	booked    []models.CreateReservationInput
	search    models.ResourceSearch
}

func (s *fakeParkingStore) GetResource(_ context.Context, id string) (models.Resource, error) {
	if s.kind == "" {
		return models.Resource{}, pgx.ErrNoRows
	}
	return models.Resource{ID: id, Name: "Miza", Type: s.kind, IsActive: true}, nil
}

func (s *fakeParkingStore) SearchResources(_ context.Context, filter models.ResourceSearch) ([]models.Resource, error) {
	s.search = filter
	return s.spots, s.searchErr
}

func (s *fakeParkingStore) CreateConfirmedReservation(_ context.Context, in models.CreateReservationInput) (models.Reservation, error) {
	if err := s.errs[in.ResourceID]; err != nil {
		return models.Reservation{}, err
	}
	s.booked = append(s.booked, in)
	pin := "000" + string(rune('0'+len(s.booked)))
	return models.Reservation{ID: "reservation-" + in.ResourceID, ResourceID: in.ResourceID, UserID: in.UserID,
		StartsAt: in.StartsAt, EndsAt: in.EndsAt, Status: models.ReservationConfirmed, CheckInCode: &pin}, nil
}

func spot(id, name string) models.Resource {
	floor := 0
	return models.Resource{ID: id, Name: name, Type: models.ResourceParkingSpot, Floor: &floor, IsActive: true}
}

type parkingResponse struct {
	Reservation models.ReservationDTO `json:"reservation"`
	CheckInPIN  string                `json:"check_in_pin"`
	Parking     struct {
		Status      string                        `json:"status"`
		Reservation *models.ReservationDTO        `json:"reservation"`
		CheckInPIN  string                        `json:"check_in_pin"`
		Resource    models.ReservationResourceDTO `json:"resource"`
	} `json:"parking"`
}

func withParking(t *testing.T, store *fakeParkingStore, authorized bool) (*httptest.ResponseRecorder, parkingResponse) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/api/reservations/with-parking", func(c *gin.Context) {
		if authorized {
			c.Set("auth_user_id", "trusted-user")
		}
	}, WithParkingHandler(store, store))
	body := `{"resource_id":"` + deskID + `","starts_at":"2030-01-10T08:00:00+01:00","ends_at":"2030-01-10T16:00:00+01:00"}`
	request := httptest.NewRequest(http.MethodPost, "/api/reservations/with-parking", strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	var parsed parkingResponse
	_ = json.Unmarshal(response.Body.Bytes(), &parsed)
	return response, parsed
}

func TestWithParkingBooksDeskAndParkingForSameUserAndTime(t *testing.T) {
	store := &fakeParkingStore{kind: models.ResourceDesk, spots: []models.Resource{spot(spotP1, "Parkirno mesto P1")}}
	response, body := withParking(t, store, true)
	if response.Code != 201 || len(store.booked) != 2 || body.Parking.Status != "BOOKED" {
		t.Fatalf("%d %s", response.Code, response.Body.String())
	}
	desk, parking := store.booked[0], store.booked[1]
	if desk.ResourceID != deskID || parking.ResourceID != spotP1 || parking.UserID != "trusted-user" ||
		!parking.StartsAt.Equal(desk.StartsAt) || !parking.EndsAt.Equal(desk.EndsAt) {
		t.Fatalf("parking is not the same user and time as the desk: %#v", store.booked)
	}
	if *store.search.Type != models.ResourceParkingSpot || !store.search.StartsAt.Equal(desk.StartsAt) {
		t.Fatalf("search for free parking used wrong filter: %#v", store.search)
	}
	if body.CheckInPIN != "0001" || body.Parking.CheckInPIN != "0002" || body.Parking.Resource.Name != "Parkirno mesto P1" ||
		body.Parking.Reservation.Status != models.ReservationConfirmed {
		t.Fatalf("unexpected body: %s", response.Body.String())
	}
}

func TestWithParkingKeepsDeskWhenParkingIsFull(t *testing.T) {
	store := &fakeParkingStore{kind: models.ResourceDesk}
	response, body := withParking(t, store, true)
	if response.Code != 201 || len(store.booked) != 1 || body.Reservation.ResourceID != deskID ||
		body.Parking.Status != "FULL" || body.Parking.Reservation != nil {
		t.Fatalf("%d %s", response.Code, response.Body.String())
	}
}

func TestWithParkingSkipsSpotTakenInTheMeantime(t *testing.T) {
	store := &fakeParkingStore{
		kind:  models.ResourceDesk,
		spots: []models.Resource{spot(spotP1, "P1"), spot(spotP2, "P2")},
		errs:  map[string]error{spotP1: &pgconn.PgError{Code: "23P01"}},
	}
	_, body := withParking(t, store, true)
	if body.Parking.Status != "BOOKED" || body.Parking.Resource.ID != spotP2 {
		t.Fatalf("second spot not booked: %#v", body.Parking)
	}

	// Both spots taken in the meantime or deactivated: the result is FULL.
	store = &fakeParkingStore{
		kind:  models.ResourceDesk,
		spots: []models.Resource{spot(spotP1, "P1"), spot(spotP2, "P2")},
		errs:  map[string]error{spotP1: &pgconn.PgError{Code: "23P01"}, spotP2: repository.ErrResourceUnavailable},
	}
	if _, body = withParking(t, store, true); body.Parking.Status != "FULL" || len(store.booked) != 1 {
		t.Fatalf("expected FULL, got %#v", body.Parking)
	}
}

func TestWithParkingReportsParkingFailureButKeepsDesk(t *testing.T) {
	for _, store := range []*fakeParkingStore{
		{kind: models.ResourceDesk, searchErr: errors.New("db down")},
		{kind: models.ResourceDesk, spots: []models.Resource{spot(spotP1, "P1")}, errs: map[string]error{spotP1: errors.New("db down")}},
	} {
		response, body := withParking(t, store, true)
		if response.Code != 201 || body.Parking.Status != "FAILED" || len(store.booked) != 1 || body.CheckInPIN == "" {
			t.Fatalf("%d %s", response.Code, response.Body.String())
		}
	}
}

func TestWithParkingRejectsWithoutBookingAnything(t *testing.T) {
	cases := []struct {
		name       string
		store      *fakeParkingStore
		authorized bool
		want       int
		code       string
	}{
		{"not a desk", &fakeParkingStore{kind: models.ResourceMeetingRoom}, true, 400, "not_a_desk"},
		{"unknown resource", &fakeParkingStore{}, true, 404, "resource_not_found"},
		{"desk taken", &fakeParkingStore{kind: models.ResourceDesk, spots: []models.Resource{spot(spotP1, "P1")},
			errs: map[string]error{deskID: &pgconn.PgError{Code: "23P01"}}}, true, 409, "reservation_conflict"},
		{"no JWT", &fakeParkingStore{kind: models.ResourceDesk}, false, 401, "unauthorized"},
	}
	for _, tc := range cases {
		response, _ := withParking(t, tc.store, tc.authorized)
		if response.Code != tc.want || !strings.Contains(response.Body.String(), tc.code) || len(tc.store.booked) != 0 {
			t.Fatalf("%s: %d %s, booked %d", tc.name, response.Code, response.Body.String(), len(tc.store.booked))
		}
	}
}

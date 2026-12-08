package server

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

// The new routes must coexist with POST /api/reservations and
// GET /api/reservations/:id, and must never run without the JWT middleware.
func TestMyReservationRoutesRequireJWTAndCoexist(t *testing.T) {
	ok := func(c *gin.Context) { c.Status(http.StatusNoContent) }
	rejectAll := func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) }
	call := func(requireJWT gin.HandlerFunc, method, path string) int {
		router := NewRouterWithReservations(fakeDatabase{}, mustOrigins(t, ""),
			nil, nil, requireJWT, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, ok, ok, ok)
		RegisterMyReservations(router, requireJWT, ok, ok)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, httptest.NewRequest(method, path, nil))
		return response.Code
	}
	const id = "11111111-1111-4111-8111-111111111111"
	for _, route := range [][2]string{
		{"GET", "/api/reservations"}, {"POST", "/api/reservations/" + id + "/cancel"},
		{"POST", "/api/reservations"}, {"GET", "/api/reservations/" + id},
	} {
		if code := call(ok, route[0], route[1]); code != http.StatusNoContent {
			t.Fatalf("%s %s with JWT: %d", route[0], route[1], code)
		}
		if code := call(rejectAll, route[0], route[1]); code != http.StatusUnauthorized {
			t.Fatalf("%s %s without JWT: %d", route[0], route[1], code)
		}
	}
}

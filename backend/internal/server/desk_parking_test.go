package server

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

// The static path /with-parking must coexist with the /:id routes and must
// never run without the JWT middleware.
func TestDeskParkingRouteRequiresJWTAndCoexists(t *testing.T) {
	status := func(code int) gin.HandlerFunc { return func(c *gin.Context) { c.Status(code) } }
	rejectAll := func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) }
	call := func(requireJWT gin.HandlerFunc, method, path string) int {
		router := NewRouterWithReservations(fakeDatabase{}, mustOrigins(t, ""),
			nil, nil, requireJWT, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil,
			status(http.StatusCreated), status(http.StatusOK), status(http.StatusOK))
		RegisterMyReservations(router, requireJWT, status(http.StatusOK), status(http.StatusAccepted))
		RegisterDeskParking(router, requireJWT, status(http.StatusTeapot))
		response := httptest.NewRecorder()
		router.ServeHTTP(response, httptest.NewRequest(method, path, nil))
		return response.Code
	}
	ok := func(c *gin.Context) { c.Next() }
	const id = "11111111-1111-4111-8111-111111111111"
	for _, route := range []struct {
		method, path string
		want         int
	}{
		{"POST", "/api/reservations/with-parking", http.StatusTeapot},
		{"POST", "/api/reservations", http.StatusCreated},
		{"POST", "/api/reservations/" + id + "/cancel", http.StatusAccepted},
		{"GET", "/api/reservations/" + id, http.StatusOK},
	} {
		if code := call(ok, route.method, route.path); code != route.want {
			t.Fatalf("%s %s with JWT: %d", route.method, route.path, code)
		}
		if code := call(rejectAll, route.method, route.path); code != http.StatusUnauthorized {
			t.Fatalf("%s %s without JWT: %d", route.method, route.path, code)
		}
	}
}

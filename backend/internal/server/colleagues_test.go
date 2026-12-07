package server

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestColleagueSearchRouteRequiresJWT(t *testing.T) {
	ok := func(c *gin.Context) { c.Status(http.StatusNoContent) }
	rejectAll := func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) }
	for _, tc := range []struct {
		requireJWT gin.HandlerFunc
		want       int
	}{{ok, http.StatusNoContent}, {rejectAll, http.StatusUnauthorized}} {
		router := NewRouter(fakeDatabase{}, mustOrigins(t, ""))
		RegisterColleagues(router, tc.requireJWT, ok)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, httptest.NewRequest("GET", "/api/colleagues?name=an", nil))
		if response.Code != tc.want {
			t.Fatalf("got %d, want %d", response.Code, tc.want)
		}
	}
}

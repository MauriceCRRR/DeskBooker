package server

import "github.com/gin-gonic/gin"

// RegisterColleagues adds the colleague location search (US-11) for any
// signed-in user.
func RegisterColleagues(router *gin.Engine, requireJWT, search gin.HandlerFunc) {
	router.GET("/api/colleagues", requireJWT, search)
}

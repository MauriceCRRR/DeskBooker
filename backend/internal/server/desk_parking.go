package server

import "github.com/gin-gonic/gin"

// RegisterDeskParking adds booking a desk together with a free parking spot
// (US-13). The route requires a valid JWT.
func RegisterDeskParking(router *gin.Engine, requireJWT, withParking gin.HandlerFunc) {
	router.POST("/api/reservations/with-parking", requireJWT, withParking)
}

// Package server wires the DeskBooker HTTP routes.
package server

import "github.com/gin-gonic/gin"

// RegisterMyReservations adds the list and cancellation of the signed-in
// user's reservations (US-10). Both routes require a valid JWT.
func RegisterMyReservations(router *gin.Engine, requireJWT, list, cancel gin.HandlerFunc) {
	router.GET("/api/reservations", requireJWT, list)
	router.POST("/api/reservations/:id/cancel", requireJWT, cancel)
}

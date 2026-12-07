// Package models also defines the "Moje rezervacije" list entries.
package models

// MyReservation is one row of the "Moje rezervacije" list: the reservation
// together with the resource it books.
type MyReservation struct {
	Reservation Reservation
	Resource    Resource
}

// ReservationResourceDTO is the public part of the booked resource.
type ReservationResourceDTO struct {
	ID    string       `json:"id"`
	Name  string       `json:"name"`
	Type  ResourceType `json:"type"`
	Floor *int         `json:"floor,omitempty"`
}

// MyReservationDTO is a public reservation together with its resource.
type MyReservationDTO struct {
	ReservationDTO
	Resource ReservationResourceDTO `json:"resource"`
}

// Public reuses Reservation.Public, so the check-in PIN is never included.
func (m MyReservation) Public() MyReservationDTO {
	return MyReservationDTO{
		ReservationDTO: m.Reservation.Public(),
		Resource: ReservationResourceDTO{
			ID: m.Resource.ID, Name: m.Resource.Name,
			Type: m.Resource.Type, Floor: m.Resource.Floor,
		},
	}
}

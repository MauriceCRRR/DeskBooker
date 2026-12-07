package models

import "time"

// Colleague is what one employee may see about another (US-11): the name,
// department and where they are booked on one day. It deliberately has no
// email, user ID, role or reservation ID.
type Colleague struct {
	FirstName  string              `json:"first_name"`
	LastName   string              `json:"last_name"`
	Department *string             `json:"department,omitempty"`
	Locations  []ColleagueLocation `json:"locations"`
}

type ColleagueLocation struct {
	ResourceName string       `json:"resource_name"`
	ResourceType ResourceType `json:"resource_type"`
	Floor        *int         `json:"floor,omitempty"`
	StartsAt     time.Time    `json:"starts_at"`
	EndsAt       time.Time    `json:"ends_at"`
}

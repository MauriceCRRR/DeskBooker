package repository

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/nik003kk/DeskBooker/backend/internal/models"
)

const maxColleagues = 20

// likePattern makes the search text literal inside ILIKE: % and _ typed by
// the user must not act as wildcards.
func likePattern(name string) string {
	escaped := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(name)
	return "%" + escaped + "%"
}

// FindColleagues returns active users whose name contains the text, each with
// their desk and meeting-room bookings that overlap [dayStart, dayEnd).
// Users without a booking that day are returned with no locations.
func (s *Store) FindColleagues(ctx context.Context, name string, dayStart, dayEnd time.Time) ([]models.Colleague, error) {
	rows, err := s.db.Query(ctx,
		"SELECT u.id, u.first_name, u.last_name, u.department, x.name, x.type, x.floor, x.starts_at, x.ends_at "+
			"FROM public.users u "+
			"LEFT JOIN ("+
			"  SELECT b.user_id, b.starts_at, b.ends_at, r.name, r.type, r.floor "+
			"  FROM public.reservations b JOIN public.resources r ON r.id = b.resource_id "+
			"  WHERE b.status IN ('PENDING','CONFIRMED','CHECKED_IN') AND r.type IN ('DESK','MEETING_ROOM') "+
			"    AND b.starts_at < $3 AND b.ends_at > $2"+
			") x ON x.user_id = u.id "+
			"WHERE u.status = 'active' AND (u.first_name ILIKE $1 OR u.last_name ILIKE $1 "+
			"  OR u.first_name || ' ' || u.last_name ILIKE $1) "+
			"ORDER BY u.last_name, u.first_name, u.id, x.starts_at",
		likePattern(name), dayStart, dayEnd)
	if err != nil {
		return nil, fmt.Errorf("find colleagues: %w", err)
	}
	defer rows.Close()

	result := make([]models.Colleague, 0)
	lastUserID := ""
	for rows.Next() {
		var userID, firstName, lastName string
		var department, resourceName, resourceType sql.NullString
		var floor sql.NullInt32
		var startsAt, endsAt sql.NullTime
		if err := rows.Scan(&userID, &firstName, &lastName, &department,
			&resourceName, &resourceType, &floor, &startsAt, &endsAt); err != nil {
			return nil, fmt.Errorf("scan colleague: %w", err)
		}
		// Rows are ordered by user, so a new ID starts a new colleague.
		if userID != lastUserID {
			if len(result) == maxColleagues {
				break
			}
			colleague := models.Colleague{FirstName: firstName, LastName: lastName, Locations: []models.ColleagueLocation{}}
			if department.Valid {
				colleague.Department = &department.String
			}
			result = append(result, colleague)
			lastUserID = userID
		}
		if !resourceName.Valid {
			continue // no booking on that day
		}
		location := models.ColleagueLocation{
			ResourceName: resourceName.String, ResourceType: models.ResourceType(resourceType.String),
			StartsAt: startsAt.Time, EndsAt: endsAt.Time,
		}
		if floor.Valid {
			n := int(floor.Int32)
			location.Floor = &n
		}
		current := &result[len(result)-1]
		current.Locations = append(current.Locations, location)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate colleagues: %w", err)
	}
	return result, nil
}

// Čista logika strani "Moje rezervacije" (US-10), brez Reacta in brez klicev API-ja.

const activeStatuses = ['PENDING', 'CONFIRMED', 'CHECKED_IN']

const labels = {
  PENDING: 'V obdelavi',
  CONFIRMED: 'Potrjena',
  CHECKED_IN: 'Prisotnost potrjena',
  COMPLETED: 'Zaključena',
  CANCELLED: 'Preklicana',
  EXPIRED: 'Potekla',
}

export function statusLabel(status) {
  return labels[status] || status
}

// Aktivna je rezervacija, ki še velja in se še ni končala.
export function isActive(reservation, now = new Date()) {
  return activeStatuses.includes(reservation.status) && new Date(reservation.ends_at) > now
}

// Preklic je mogoč samo pred check-inom; enako pravilo uveljavlja API.
export function canCancel(reservation, now = new Date()) {
  return isActive(reservation, now) && reservation.status !== 'CHECKED_IN'
}

// Aktivne so urejene od najbližje, zgodovina od najnovejše.
export function splitReservations(reservations, now = new Date()) {
  const byStart = (a, b) => new Date(a.starts_at) - new Date(b.starts_at)
  return {
    active: reservations.filter(item => isActive(item, now)).sort(byStart),
    history: reservations.filter(item => !isActive(item, now)).sort((a, b) => byStart(b, a)),
  }
}

// US-13: lastna miza in parkirno mesto z enakim terminom sta povezani
// rezervaciji. Preklicane se ne povezujejo.
const linkedType = { DESK: 'PARKING_SPOT', PARKING_SPOT: 'DESK' }

export function linkedReservation(reservation, reservations) {
  const sameTime = other => Date.parse(other.starts_at) === Date.parse(reservation.starts_at) &&
    Date.parse(other.ends_at) === Date.parse(reservation.ends_at)
  if (reservation.status === 'CANCELLED' || !linkedType[reservation.resource.type]) return null
  return reservations.find(other => other.resource.type === linkedType[reservation.resource.type] &&
    other.status !== 'CANCELLED' && sameTime(other)) || null
}

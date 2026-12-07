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

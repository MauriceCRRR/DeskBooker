import { bookingSummary } from './booking-selection.js'

export function confirmedBookingDetails(state) {
  const reservation = state?.booking?.reservation
  const pin = state?.booking?.check_in_pin
  const summary = bookingSummary(state?.selection)
  if (!summary || !reservation || reservation.status !== 'CONFIRMED' ||
      typeof reservation.id !== 'string' || !reservation.id ||
      reservation.resource_id !== state.selection.resource.id ||
      !/^\d{4}$/.test(pin || '')) return null
  return { ...summary, id: reservation.id, pin, status: reservation.status }
}

export const parkingMessages = Object.freeze({
  FULL: 'Parkirna mesta so zasedena, rezervacija mize pa je bila uspesna.',
  FAILED: 'Parkirnega mesta ni bilo mogoce rezervirati, rezervacija mize pa je bila uspesna. Parkirno mesto lahko rezerviras posebej.',
})

// US-13: kaj prikazati o parkirnem mestu; null, ce ga uporabnik ni izbral.
export function parkingDetails(state) {
  const parking = state?.booking?.parking
  if (!parking) return null
  if (parking.status !== 'BOOKED') {
    return { status: parking.status, message: parkingMessages[parking.status] || parkingMessages.FAILED }
  }
  return {
    status: 'BOOKED', id: parking.reservation.id, pin: parking.check_in_pin,
    resourceName: parking.resource.name, floor: parking.resource.floor ?? null,
  }
}

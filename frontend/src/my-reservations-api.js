import { authorizedFetch } from './auth-api.js'

function validReservation(value) {
  return typeof value?.id === 'string' && typeof value.status === 'string' &&
    Number.isFinite(Date.parse(value.starts_at)) && Number.isFinite(Date.parse(value.ends_at))
}

export async function loadMyReservations(options = {}) {
  const response = await authorizedFetch('/reservations', options)
  const body = await response.json()
  const list = body?.reservations
  if (!Array.isArray(list) || !list.every(item => validReservation(item) && typeof item.resource?.name === 'string')) {
    throw new Error('Streznik ni vrnil veljavnega seznama rezervacij.')
  }
  return list
}

export async function cancelReservation(id, options = {}) {
  let response
  try {
    response = await authorizedFetch('/reservations/' + encodeURIComponent(id) + '/cancel', { ...options, method: 'POST' })
  } catch (error) {
    if (error.status === 409) throw new Error('Te rezervacije ni vec mogoce preklicati.', { cause: error })
    if (error.status === 404) throw new Error('Rezervacija ni na voljo.', { cause: error })
    throw error
  }
  const body = await response.json()
  if (!validReservation(body?.reservation) || body.reservation.id !== id || body.reservation.status !== 'CANCELLED') {
    throw new Error('Streznik ni potrdil preklica. Osvezi seznam rezervacij.')
  }
  return body.reservation
}

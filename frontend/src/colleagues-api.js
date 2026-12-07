import { authorizedFetch } from './auth-api.js'

function validColleague(value) {
  return typeof value?.first_name === 'string' && typeof value.last_name === 'string' &&
    Array.isArray(value.locations) && value.locations.every(location =>
      typeof location?.resource_name === 'string' &&
      Number.isFinite(Date.parse(location.starts_at)) && Number.isFinite(Date.parse(location.ends_at)))
}

export async function searchColleagues(name, date, options = {}) {
  const query = new URLSearchParams({ name: name.trim(), date })
  let response
  try {
    response = await authorizedFetch('/colleagues?' + query, options)
  } catch (error) {
    if (error.status === 400) throw new Error('Preveri ime in datum iskanja.', { cause: error })
    throw error
  }
  const body = await response.json()
  if (!Array.isArray(body?.colleagues) || !body.colleagues.every(validColleague)) {
    throw new Error('Strežnik ni vrnil veljavnih rezultatov iskanja.')
  }
  return body.colleagues
}

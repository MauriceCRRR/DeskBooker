// Čista logika strani "Najdi sodelavca" (US-11).

const officeZone = 'Europe/Ljubljana'
const dayMs = 24 * 60 * 60 * 1000

// Datum v pisarni kot YYYY-MM-DD (švedski zapis datuma je ravno tak).
export function officeDate(now = new Date(), daysAhead = 0) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: officeZone }).format(new Date(now.getTime() + daysAhead * dayMs))
}

// Vrne sporočilo o napaki ali prazen niz, če je iskanje veljavno.
export function validateSearch(name, date, now = new Date()) {
  const length = [...name.trim()].length
  if (length < 2) return 'Vnesi vsaj 2 znaka imena ali priimka.'
  if (length > 50) return 'Ime je predolgo (največ 50 znakov).'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < officeDate(now) || date > officeDate(now, 30)) {
    return 'Izberi datum med danes in 30 dni naprej.'
  }
  return ''
}

function officeTime(value) {
  return new Intl.DateTimeFormat('sl-SI', { timeZone: officeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

// Npr. "Miza B12, 2. nadstropje, 08:00–16:00".
export function locationText(location) {
  const floor = location.floor != null ? `, ${location.floor}. nadstropje` : ''
  return `${location.resource_name}${floor}, ${officeTime(location.starts_at)}–${officeTime(location.ends_at)}`
}

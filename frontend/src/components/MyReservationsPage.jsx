import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { Button, ButtonLink, Card, StatusBadge } from './ui.jsx'
import { checkInPath } from '../check-in-api.js'
import { cancelReservation, loadMyReservations } from '../my-reservations-api.js'
import { canCancel, linkedReservation, splitReservations, statusLabel } from '../my-reservations.js'
import { resourceTypeNames } from '../resource-card.js'
import { paths } from '../routes.js'

const statusTones = { CONFIRMED: 'blue', PENDING: 'blue', CHECKED_IN: 'green' }

function officeTime(value) {
  return new Intl.DateTimeFormat('sl-SI', { timeZone: 'Europe/Ljubljana', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function ReservationCard({ reservation, linked, children }) {
  const { resource } = reservation
  return (
    <Card as="article" className="listing-card">
      <div className="listing-top">
        <StatusBadge tone={statusTones[reservation.status]}>{statusLabel(reservation.status)}</StatusBadge>
      </div>
      <h3>{resource.name}</h3>
      <p>
        {resourceTypeNames[resource.type] || resource.type}
        {resource.floor != null && ` · ${resource.floor}. nadstropje`}
        <br />
        {officeTime(reservation.starts_at)} – {officeTime(reservation.ends_at)}
      </p>
      {linked && <p className="field-hint">Povezana rezervacija: {linked.resource.name}</p>}
      {children}
    </Card>
  )
}

export default function MyReservationsPage() {
  const { token, logout } = useAuth()
  const [reservations, setReservations] = useState(null)
  const [error, setError] = useState('')
  const [confirmingId, setConfirmingId] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [reload, setReload] = useState(0)
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'
  const refresh = useCallback(() => setReload(value => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    loadMyReservations({ token, logout, apiBaseUrl, signal: controller.signal }).then(list => {
      if (!controller.signal.aborted) setReservations(list)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Rezervacij ni mogoče naložiti. Poskusi znova.')
    })
    return () => controller.abort()
  }, [token, logout, apiBaseUrl, reload])

  async function cancel(id) {
    setCancelling(true)
    setError('')
    try {
      await cancelReservation(id, { token, logout, apiBaseUrl })
    } catch (err) {
      // TypeError pomeni, da zahteva sploh ni prišla do strežnika.
      setError(err instanceof TypeError ? 'Povezava s strežnikom ni uspela. Poskusi znova.' : err.message)
    }
    setCancelling(false)
    setConfirmingId(null)
    refresh() // tudi po zavrnitvi: stanje na strežniku se je morda spremenilo
  }

  if (!reservations) {
    return error
      ? <Card><h1>Moje rezervacije</h1><p role="alert">{error}</p><Button onClick={() => { setError(''); refresh() }}>Poskusi znova</Button></Card>
      : <Card aria-busy="true"><p role="status">Nalagam rezervacije ...</p></Card>
  }

  const { active, history } = splitReservations(reservations)
  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">Tvoji termini</span>
          <h1>Moje rezervacije</h1>
          <p>Pregled aktivnih in preteklih rezervacij. Če ne prideš, rezervacijo prekliči, da se vir sprosti.</p>
        </div>
        <ButtonLink to={paths.search} variant="secondary">Nova rezervacija</ButtonLink>
      </div>
      {error && <p role="alert">{error} <Button variant="ghost" onClick={() => { setError(''); refresh() }}>Osveži seznam</Button></p>}

      <section aria-labelledby="active-title">
        <div className="section-heading"><h2 id="active-title">Aktivne rezervacije</h2></div>
        {active.length === 0 && <p>Nimaš aktivnih rezervacij. <Link to={paths.search}>Poišči prost vir</Link>.</p>}
        <div className="resource-grid">
          {active.map(reservation => (
            <ReservationCard key={reservation.id} reservation={reservation} linked={linkedReservation(reservation, reservations)}>
              {reservation.status === 'CONFIRMED' && <p><Link to={checkInPath(reservation.id)}>Odpri check-in</Link></p>}
              {canCancel(reservation) && (confirmingId === reservation.id ? (
                <div role="group" aria-label="Potrditev preklica">
                  <p>Res želiš preklicati to rezervacijo?</p>
                  <Button disabled={cancelling} onClick={() => cancel(reservation.id)}>Da, prekliči</Button>{' '}
                  <Button variant="ghost" disabled={cancelling} onClick={() => setConfirmingId(null)}>Ne</Button>
                </div>
              ) : (
                <Button variant="secondary" onClick={() => setConfirmingId(reservation.id)}>Prekliči rezervacijo</Button>
              ))}
            </ReservationCard>
          ))}
        </div>
      </section>

      <section aria-labelledby="history-title">
        <div className="section-heading"><h2 id="history-title">Zgodovina</h2></div>
        {history.length === 0 && <p>V zgodovini še ni rezervacij.</p>}
        <div className="resource-grid">
          {history.map(reservation => <ReservationCard key={reservation.id} reservation={reservation} linked={linkedReservation(reservation, reservations)} />)}
        </div>
      </section>
    </div>
  )
}

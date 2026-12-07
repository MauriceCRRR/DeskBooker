import { useState } from 'react'
import { useAuth } from '../AuthContext.jsx'
import { Button, Card, Field } from './ui.jsx'
import { searchColleagues } from '../colleagues-api.js'
import { locationText, officeDate, validateSearch } from '../colleagues.js'

export default function ColleaguesPage() {
  const { token, logout } = useAuth()
  const [name, setName] = useState('')
  const [date, setDate] = useState(officeDate())
  const [colleagues, setColleagues] = useState(null) // null = še ni bilo iskanja
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

  async function handleSubmit(event) {
    event.preventDefault()
    const problem = validateSearch(name, date)
    setError(problem)
    setColleagues(null)
    if (problem) return
    setSearching(true)
    try {
      setColleagues(await searchColleagues(name, date, { token, logout, apiBaseUrl }))
    } catch (err) {
      setError(err instanceof TypeError ? 'Povezava s strežnikom ni uspela. Poskusi znova.' : err.message)
    }
    setSearching(false)
  }

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <span className="eyebrow">Sodelavci</span>
          <h1>Najdi sodelavca</h1>
          <p>Poišči, katero mizo ali sejno sobo ima sodelavec rezervirano na izbrani dan.</p>
        </div>
      </div>
      <Card className="filter-card" aria-label="Iskanje sodelavca">
        <form onSubmit={handleSubmit} className="filter-form" role="search">
          <Field label="Ime ali priimek" type="search" placeholder="npr. Novak" value={name} onChange={event => setName(event.target.value)} />
          <Field label="Datum" type="date" min={officeDate()} max={officeDate(new Date(), 30)} value={date} onChange={event => setDate(event.target.value)} />
          <div className="filter-actions">
            <Button type="submit" disabled={searching}>Poišči</Button>
          </div>
        </form>
      </Card>
      {error && <p role="alert">{error}</p>}
      {colleagues && colleagues.length === 0 && <p role="status">Ni sodelavca s tem imenom.</p>}
      {colleagues && colleagues.length > 0 && (
        <ul className="colleague-list" aria-label="Rezultati iskanja">
          {colleagues.map((colleague, index) => (
            <li key={index}>
              <strong>{colleague.first_name} {colleague.last_name}</strong>
              {colleague.department && <span> ({colleague.department})</span>}
              {colleague.locations.length === 0
                ? <span> – Sodelavec na ta dan nima rezerviranega mesta</span>
                : colleague.locations.map((location, i) => <div key={i}>– {locationText(location)}</div>)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

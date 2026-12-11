import { useId, useState } from 'react'
import { matchingSchools } from '@/data/dining'
import './SchoolCards.css'

/**
 * One tap to a menu on a first visit (AGENT_NOTES issue 55, plan task H2). With
 * more than a handful of schools a filter keeps the list short on a phone.
 */
export default function SchoolCards({ onSelect }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  const statusId = useId()
  const schools = matchingSchools(query)
  return (
    <>
      <div className="school-cards__find">
        <label htmlFor={inputId}>Find your school</label>
        <input
          id={inputId}
          type="search"
          value={query}
          autoComplete="off"
          placeholder="e.g. Purdue, Berkeley or UMass"
          aria-describedby={statusId}
          onChange={(event) => setQuery(event.target.value.slice(0, 80))}
        />
      </div>
      <p id={statusId} className="school-cards__status" aria-live="polite">
        {query.trim()
          ? schools.length
            ? `${schools.length} ${schools.length === 1 ? 'school matches' : 'schools match'}.`
            : `No school matches “${query.trim()}” yet.`
          : `${schools.length} schools so far.`}
      </p>
      <ul className="dining__school-cards">
        {schools.map((option) => (
          <li key={option.id}>
            <button type="button" onClick={() => onSelect(option)}>
              <strong>{option.name}</strong>
              <span>{option.cafe.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

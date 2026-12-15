import { useEffect, useRef, useState } from 'react'
import AppIcon from '@/components/AppIcon'
import { DINING_SCHOOL_OPTIONS as schoolOptions } from '@/data/dining'

const schoolListId = 'dining-school-options'

export default function SchoolPicker({ value, error, onChange, onSelect }) {
  const input = useRef(null)
  const [query, setQuery] = useState(null)
  const [activeIndex, setActiveIndex] = useState(-1)
  const options = query
    ? schoolOptions.filter((school) =>
        [school.name.toLowerCase(), ...school.aliases].some((name) => name.includes(query)),
      )
    : schoolOptions
  const open = query !== null && options.length > 0
  const active = open ? options[activeIndex] : null
  // The list scrolls inside a bounded height, so the arrow keys keep the active
  // school in view.
  useEffect(() => {
    if (active)
      document.getElementById(`${schoolListId}-${active.id}`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function choose(school) {
    setQuery(null)
    setActiveIndex(-1)
    onSelect(school)
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      if (!open) {
        setQuery('')
        setActiveIndex(direction === 1 ? 0 : schoolOptions.length - 1)
      } else {
        const next =
          activeIndex < 0 ? (direction === 1 ? 0 : options.length - 1) : activeIndex + direction
        setActiveIndex(Math.max(0, Math.min(options.length - 1, next)))
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setQuery(null)
    } else if (event.key === 'Enter') {
      if (active) {
        event.preventDefault()
        choose(active)
      } else {
        setQuery(null)
      }
    }
  }

  return (
    <div className="dining__field">
      <label htmlFor="dining-school">Your school</label>
      <div
        className="dining__school-picker"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setQuery(null)
        }}
      >
        <input
          ref={input}
          id="dining-school"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? schoolListId : undefined}
          aria-activedescendant={active ? `${schoolListId}-${active.id}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'dining-school-error' : undefined}
          autoComplete="off"
          value={value}
          placeholder="Search or select a school"
          onClick={() => {
            if (!open) {
              setQuery('')
              setActiveIndex(-1)
            }
          }}
          onChange={(event) => {
            const next = event.target.value
            onChange(next)
            setQuery(next.trim().toLowerCase())
            setActiveIndex(-1)
          }}
          onKeyDown={handleKey}
        />
        <button
          type="button"
          className="dining__school-toggle"
          aria-label={open ? 'Hide schools' : 'Show all schools'}
          aria-expanded={open}
          aria-controls={open ? schoolListId : undefined}
          onClick={() => {
            input.current.focus()
            setQuery(open ? null : '')
            setActiveIndex(-1)
          }}
        >
          <AppIcon name="chevronDown" size={18} />
        </button>
        {open && (
          <ul
            className="dining__school-options"
            id={schoolListId}
            role="listbox"
            aria-label="Schools"
          >
            {options.map((school) => (
              <li
                key={school.id}
                id={`${schoolListId}-${school.id}`}
                role="option"
                aria-selected={school.id === active?.id}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(school)}
              >
                {school.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p id="dining-school-error" className="dining__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

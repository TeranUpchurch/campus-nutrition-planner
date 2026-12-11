/**
 * Quick actions (design refresh, 2026-12-10): one box to jump to any page,
 * start logging a meal, search foods or switch the theme, like Spotlight on a
 * Mac or the command menus in Linear and Raycast.
 *
 * Opens with Ctrl+K / ⌘K, with "/" when the focus is not in a field, from the
 * side bar's search button, or with the `cnp:quick-actions` window event.
 * A native <dialog> keeps focus inside and closes on Escape; the input is a
 * combobox over a listbox, so arrow keys and screen readers work as in a menu.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import useAuth from '@/hooks/useAuth'
import { setThemePreference } from '@/data/theme'
import { campusToday } from '@/data/dining'
import { shiftDay } from '@/data/logDay'
import { MORE_LINKS, NAV_LINKS, ROUTES } from '@/utils/navigation'
import { QUICK_ACTIONS_EVENT, shortcutLabel } from '@/utils/quickActions'
import './CommandPalette.css'

const MEAL_ACTIONS = [
  { id: 'breakfast', label: 'Log breakfast', icon: 'sun' },
  { id: 'lunch', label: 'Log lunch', icon: 'dining' },
  { id: 'dinner', label: 'Log dinner', icon: 'moon' },
  { id: 'snacks', label: 'Log a snack', icon: 'apple' },
]

function buildActions({ signedIn }) {
  const pages = [...NAV_LINKS, ...MORE_LINKS].map(({ to, label, icon }) => ({
    id: `page:${to}`,
    group: 'Go to',
    label,
    icon,
    keywords: 'page open go',
    to,
  }))
  pages.push(
    {
      id: 'page:help',
      group: 'Go to',
      label: 'Help',
      icon: 'help',
      keywords: 'how targets',
      to: ROUTES.HELP,
    },
    {
      id: 'page:about',
      group: 'Go to',
      label: 'About and credits',
      icon: 'leaf',
      keywords: 'about',
      to: ROUTES.ABOUT,
    },
    {
      id: 'page:privacy',
      group: 'Go to',
      label: 'Privacy',
      icon: 'profile',
      keywords: 'data',
      to: ROUTES.PRIVACY,
    },
  )
  const log = [
    ...MEAL_ACTIONS.map(({ id, label, icon }) => ({
      id: `log:${id}`,
      group: 'Log food',
      label,
      icon,
      keywords: 'add food eat meal',
      to: `${ROUTES.LOG}?meal=${id}`,
    })),
    {
      id: 'log:yesterday',
      group: 'Log food',
      label: "Log yesterday's food",
      icon: 'chevronLeft',
      keywords: 'past day previous',
      to: () => `${ROUTES.LOG}?date=${shiftDay(campusToday(), -1)}`,
    },
    {
      id: 'log:dining',
      group: 'Log food',
      label: 'Log from the dining menu',
      icon: 'dining',
      keywords: 'campus hall menu',
      to: `${ROUTES.LOG}?source=dining`,
    },
    {
      id: 'log:manual',
      group: 'Log food',
      label: 'Enter a food yourself',
      icon: 'plus',
      keywords: 'manual quick add calories custom',
      to: `${ROUTES.LOG}?source=manual`,
    },
  ]
  const settings = [
    {
      id: 'theme:light',
      group: 'Appearance',
      label: 'Use light appearance',
      icon: 'sun',
      keywords: 'theme mode',
      run: () => setThemePreference('light'),
    },
    {
      id: 'theme:dark',
      group: 'Appearance',
      label: 'Use dark appearance',
      icon: 'moon',
      keywords: 'theme mode night',
      run: () => setThemePreference('dark'),
    },
    {
      id: 'theme:system',
      group: 'Appearance',
      label: 'Match system appearance',
      icon: 'monitor',
      keywords: 'theme mode auto',
      run: () => setThemePreference('system'),
    },
  ]
  if (!signedIn)
    settings.push({
      id: 'account:signin',
      group: 'Account',
      label: 'Sign in',
      icon: 'profile',
      keywords: 'log in account',
      to: ROUTES.LOGIN,
    })
  return [...log, ...pages, ...settings]
}

/** Every word typed must appear in the label or keywords; label matches rank first. */
function matchActions(actions, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return actions
  return actions
    .map((action) => {
      const label = action.label.toLowerCase()
      const haystack = `${label} ${action.keywords ?? ''} ${action.group.toLowerCase()}`
      if (!words.every((word) => haystack.includes(word))) return null
      const score = label.startsWith(words[0]) ? 0 : words.every((w) => label.includes(w)) ? 1 : 2
      return { action, score }
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .map(({ action }) => action)
}

/** Results in their groups, in order of first appearance, keeping each one's index. */
function groupResults(results) {
  const groups = new Map()
  results.forEach((action, index) => {
    if (!groups.has(action.group)) groups.set(action.group, [])
    groups.get(action.group).push({ action, index })
  })
  return [...groups].map(([group, items]) => ({ group, items }))
}

export default function CommandPalette() {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const navigate = useNavigate()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const baseId = useId()

  const actions = useMemo(() => buildActions({ signedIn: Boolean(user) }), [user])
  const results = useMemo(() => {
    // Grouped before indexing, so arrow keys follow the order on screen.
    const matched = groupResults(matchActions(actions, query)).flatMap(({ items }) =>
      items.map(({ action }) => action),
    )
    const text = query.trim()
    if (text.length < 2) return matched
    // Typed text can always become a food search on Log Food.
    return [
      ...matched,
      {
        id: 'search:food',
        group: 'Search',
        label: `Search foods for “${text}”`,
        icon: 'search',
        to: `${ROUTES.LOG}?source=common&q=${encodeURIComponent(text.slice(0, 100))}`,
      },
    ]
  }, [actions, query])

  const show = useCallback(() => {
    setQuery('')
    setActive(0)
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      inputRef.current?.focus()
    } else if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (dialogRef.current?.open) close()
        else show()
      } else if (
        event.key === '/' &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(QUICK_ACTIONS_EVENT, show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(QUICK_ACTIONS_EVENT, show)
    }
  }, [show, close])

  // Keep the highlighted option in view while moving with the arrow keys.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (action) => {
    if (!action) return
    close()
    if (action.run) action.run()
    if (action.to)
      navigate(typeof action.to === 'function' ? action.to() : action.to, { viewTransition: true })
  }

  const onInputKey = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => (results.length ? (index + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => (results.length ? (index - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Home' && event.ctrlKey) {
      setActive(0)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(results[active])
    }
  }

  const listId = `${baseId}-list`
  const optionId = (index) => `${baseId}-option-${index}`

  return (
    <dialog
      ref={dialogRef}
      className="quick-actions"
      aria-label="Quick actions"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        // A click on the dimmed backdrop (the dialog element itself) closes it.
        if (event.target === dialogRef.current) close()
      }}
    >
      {open && (
        <div className="quick-actions__panel">
          <div className="quick-actions__field">
            <AppIcon name="search" size={20} />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results.length ? optionId(active) : undefined}
              aria-label="Search pages and actions"
              placeholder="Search pages, actions or foods…"
              autoComplete="off"
              spellCheck="false"
              maxLength={100}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onInputKey}
            />
            <kbd className="quick-actions__esc">Esc</kbd>
          </div>
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            className="quick-actions__list"
            aria-label="Results"
          >
            {groupResults(results).map(({ group, items }) => (
              <div key={group} role="group" aria-labelledby={`${baseId}-${group}`}>
                <p id={`${baseId}-${group}`} className="quick-actions__group" role="presentation">
                  {group}
                </p>
                {items.map(({ action, index }) => (
                  <div
                    key={action.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    data-index={index}
                    className="quick-actions__option"
                    onPointerMove={() => index !== active && setActive(index)}
                    onClick={() => run(action)}
                  >
                    <span className="quick-actions__icon">
                      <AppIcon name={action.icon} size={18} />
                    </span>
                    <span className="quick-actions__label">{action.label}</span>
                    {index === active && (
                      <AppIcon name="arrow" size={16} className="quick-actions__enter" />
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {results.length === 0 && (
            <p className="quick-actions__empty" role="status">
              Nothing matches “{query.trim()}”.
            </p>
          )}
          <p className="quick-actions__hint" aria-hidden="true">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> to move
            </span>
            <span>
              <kbd>Enter</kbd> to open
            </span>
            <span>
              <kbd>{shortcutLabel()}</kbd> anytime
            </span>
          </p>
        </div>
      )}
    </dialog>
  )
}

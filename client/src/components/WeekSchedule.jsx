import { useRef, useState } from 'react'
import { dayTimeline } from '../../../shared/planningWeek.js'
import { formatDiningDate } from '@/data/dining'
import { formatMealMinute } from '@/data/mealTimes'

const SCALE = 1.2
const LINE_HEIGHT = 11
const BLOCK_PADDING = 1

function blockNote(block) {
  const notes = []
  if (block.status === 'conflict') notes.push('Schedule conflict')
  if (block.status === 'short') notes.push('Shorter free portion')
  if (block.parts > 1) notes.push(`Part ${block.part} of ${block.parts}`)
  return notes.join(' · ')
}

export default function WeekSchedule({
  dates,
  savedByDate,
  events,
  settings,
  today,
  minute,
  onOpenDay,
}) {
  const [selected, setSelected] = useState(null)
  const details = useRef(null)
  const days = dates.map((date) => ({
    date,
    plan: savedByDate[date]?.plan,
    blocks: dayTimeline(savedByDate[date]?.plan, events, date, {
      minute: date === today ? minute : 0,
      settings,
    }),
  }))
  const blocks = days.flatMap((day) => day.blocks)
  const start = Math.floor(Math.min(360, ...blocks.map((block) => block.start)) / 60) * 60
  const end = Math.ceil(Math.max(1320, ...blocks.map((block) => block.end)) / 60) * 60
  const hours = Array.from({ length: (end - start) / 60 + 1 }, (_, index) => start + index * 60)
  const gridLines = Array.from({ length: (end - start) / 30 }, (_, index) => start + index * 30)
  return (
    <>
      <div className="week-schedule__legend">
        <span>● Meals</span>
        <span>■ Classes &amp; events</span>
        <span>⚠ Schedule conflict</span>
      </div>
      <div
        className="week-schedule__scroll"
        tabIndex={0}
        role="region"
        aria-label="Weekly meal and class calendar"
      >
        <div
          className="week-schedule"
          style={{
            '--slot-line-height': LINE_HEIGHT + 'px',
            '--slot-padding': BLOCK_PADDING + 'px',
          }}
        >
          <div className="week-schedule__ruler">
            <div className="week-schedule__header">Local time</div>
            <div className="week-schedule__track" style={{ height: (end - start) * SCALE }}>
              {hours.map((hour) => (
                <span key={hour} style={{ top: (hour - start) * SCALE }}>
                  {formatMealMinute(hour)}
                </span>
              ))}
            </div>
          </div>
          {days.map(({ date, plan, blocks }) => (
            <div className="week-schedule__day" key={date}>
              <div className="week-schedule__header">
                <button type="button" disabled={date < today} onClick={() => onOpenDay(date)}>
                  {formatDiningDate(date)}
                  {date === today ? ' · Today' : ''}
                </button>
                {!plan && <small>{date < today ? 'No saved plan' : 'Not planned yet'}</small>}
                {plan && !plan.meals.length && <small>No eligible meals · see Meals view</small>}
              </div>
              <div className="week-schedule__track" style={{ height: (end - start) * SCALE }}>
                {gridLines.map((time) => (
                  <div
                    className={
                      'week-schedule__line' + (time % 60 ? ' week-schedule__line--half' : '')
                    }
                    key={time}
                    style={{ top: (time - start) * SCALE }}
                  />
                ))}
                {blocks.map((block) => {
                  const height = (block.end - block.start) * SCALE
                  const lines = Math.floor((height - 2 * BLOCK_PADDING) / LINE_HEIGHT)
                  const time = formatMealMinute(block.start) + ' – ' + formatMealMinute(block.end)
                  const note = blockNote(block)
                  const label = [block.title, time, block.subtitle, note]
                    .filter(Boolean)
                    .join(' · ')
                  const showTime = lines >= (block.subtitle ? 3 : 2)
                  const showNote = note && lines >= 5
                  const subtitleLines = lines - 1 - Number(showTime) - Number(Boolean(showNote))
                  return (
                    <button
                      type="button"
                      key={block.id}
                      className={
                        'week-schedule__block week-schedule__block--' +
                        block.kind +
                        (block.status === 'conflict' ? ' week-schedule__block--conflict' : '')
                      }
                      style={{
                        top: (block.start - start) * SCALE,
                        height,
                        left: `calc(${(block.lane * 100) / block.laneCount}% + 2px)`,
                        width: `calc(${100 / block.laneCount}% - 4px)`,
                      }}
                      title={label}
                      aria-label={label}
                      aria-haspopup="dialog"
                      onClick={() => {
                        setSelected({ date, block, time, note })
                        details.current.showModal()
                      }}
                    >
                      {lines >= 1 && (
                        <strong>
                          {block.status === 'conflict' ? '⚠ ' : ''}
                          {block.title}
                        </strong>
                      )}
                      {showTime && <span>{time}</span>}
                      {block.subtitle && subtitleLines > 0 && (
                        <small style={{ '--subtitle-lines': subtitleLines }}>
                          {block.subtitle}
                        </small>
                      )}
                      {showNote && <b>{note}</b>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <dialog className="week-schedule__details" ref={details} aria-label="Schedule slot details">
        {selected && (
          <>
            <h3>{selected.block.title}</h3>
            <p>
              {formatDiningDate(selected.date)} · {selected.time}
            </p>
            {selected.block.subtitle && <p>{selected.block.subtitle}</p>}
            {selected.note && (
              <p>
                {selected.note}
                {selected.block.status === 'conflict' &&
                  '. No free eating time remains during service.'}
              </p>
            )}
          </>
        )}
        <form method="dialog">
          <button className="planner__secondary" type="submit">
            Close
          </button>
        </form>
      </dialog>
    </>
  )
}

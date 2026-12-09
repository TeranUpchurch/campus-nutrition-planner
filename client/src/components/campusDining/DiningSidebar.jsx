import { campusToday, formatDiningDate } from '@/data/dining'

function HoursList({ rows }) {
  return rows.length > 0 ? (
    <dl className="dining__hours-list">
      {rows.map((row, index) => (
        <div key={`${row.name}-${index}`}>
          <dt>{row.name}</dt>
          <dd>{row.hours}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="dining__muted">Hours have not been published for this date.</p>
  )
}

/** Hours, notes about the food details, and other dining locations. */
export default function DiningSidebar({ menu, school, date }) {
  return (
    <aside className="dining__sidebar" aria-label="Dining hours and information">
      <section className="dining__panel" id="dining-hours">
        <h4>Hours for {formatDiningDate(date)}</h4>
        {date === campusToday(new Date(), school.timezone) && menu.cafe.currentStatus && (
          <p className="dining__muted">Dining site reports: {menu.cafe.currentStatus}</p>
        )}
        <HoursList rows={menu.hours.daily} />
        <details className="dining__weekly-hours">
          <summary>Weekly dining hours</summary>
          <HoursList rows={menu.hours.weekly} />
        </details>
        {menu.cafe.weeklyMenuUrl && (
          <a href={menu.cafe.weeklyMenuUrl} target="_blank" rel="noreferrer">
            View / print the weekly menu ↗
          </a>
        )}
      </section>
      <section className="dining__panel">
        <h4>About the food details</h4>
        <p>
          Nutrition, ingredients, and labels come from the official dining menu. Some items do not
          have published details.
        </p>
        {school.id === 'ut-austin' && (
          <p>UT Austin does not endorse CNP or the information as presented here.</p>
        )}
        <p>
          Allergen labels can be incomplete, and food is prepared in shared kitchens. For food
          allergies or specific dietary needs, speak with the dining manager.
        </p>
        {school.id === 'pacific' && (
          <a
            href="https://pacific.cafebonappetit.com/food-allergens/"
            target="_blank"
            rel="noreferrer"
          >
            Pacific allergy information ↗
          </a>
        )}
      </section>
      {menu.otherCafes.length > 0 && (
        <section className="dining__panel">
          <h4>Other dining locations</h4>
          <p>Open their official menus and hours:</p>
          <ul className="dining__cafe-links">
            {menu.otherCafes.map((cafe) => (
              <li key={cafe.url}>
                <a href={cafe.url} target="_blank" rel="noreferrer">
                  {cafe.name} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  )
}

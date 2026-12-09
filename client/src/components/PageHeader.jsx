import { Link, useLocation } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import AccountControl from '@/components/AccountControl'
import ThemeControl from '@/components/ThemeControl'
import { APP_NAME } from '@/utils/constants'
import { ROUTES } from '@/utils/navigation'
import { selectedDiningSchool } from '@/data/dining'

const PAGE_INFO = {
  [ROUTES.DASHBOARD]: {
    title: 'Dashboard',
    description: 'Your meals and daily nutrition, at a glance.',
  },
  [ROUTES.MEAL_PLAN]: {
    title: 'Meal Plan',
    description:
      'See your meals for today and the week, planned around your schedule and food log.',
  },
  [ROUTES.DINING]: {
    title: 'Campus Dining',
    description: 'Explore campus meals, dining hours, and the details behind your food.',
  },
  [ROUTES.LOG]: {
    title: 'Log Food',
    description: 'Add your own food or choose from your campus dining menu.',
  },
  [ROUTES.SCHEDULE]: {
    title: 'Your Schedule',
    description: 'Your classes, work shifts, and workouts, all in one place.',
  },
  [ROUTES.PROFILE]: {
    title: 'Your Profile',
    description: 'Set the personal details that shape your daily nutrition targets.',
  },
}

function PageHeader() {
  const { pathname } = useLocation()
  const pagePath = pathname.replace(/\/+$/, '') || ROUTES.DASHBOARD
  const info = PAGE_INFO[pagePath] || {
    title: 'Page not found',
    description: 'Choose a page from the navigation to continue.',
  }
  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: selectedDiningSchool().timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date())
  return (
    <header className="app__header">
      <div className="app__heading">
        <p className="app__brand">
          {APP_NAME}
          <span className="app__brand-dot" aria-hidden="true" />
        </p>
        <h1 id="page-title">{info.title}</h1>
        <p className="app__description">{info.description}</p>
      </div>
      <div className="app__header-actions">
        <Link to={ROUTES.DINING} className="app__food-search">
          <AppIcon name="search" size={19} />
          <span>Find campus food</span>
          <span className="app__search-arrow">
            <AppIcon name="arrow" size={17} />
          </span>
        </Link>
        <Link
          to={ROUTES.SCHEDULE}
          className="app__header-button"
          aria-label={`Open schedule, ${date}`}
          title={date}
        >
          <AppIcon name="schedule" />
        </Link>
        <Link
          to={ROUTES.PROFILE}
          className="app__header-button app__header-button--profile"
          aria-label="View profile"
          title="Your profile"
        >
          <AppIcon name="profile" />
        </Link>
        <AccountControl />
        <ThemeControl />
      </div>
    </header>
  )
}

export default PageHeader

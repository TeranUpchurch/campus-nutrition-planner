import { Link, useLocation } from 'react-router-dom'
import AppIcon from '@/components/AppIcon'
import AccountControl from '@/components/AccountControl'
import ThemeControl from '@/components/ThemeControl'
import { APP_NAME } from '@/utils/constants'
import { ROUTES } from '@/utils/navigation'
import { todayTimezone } from '@/data/dining'
import usePageTitle from '@/hooks/usePageTitle'
import { formatDate } from '@/utils/format'
import { t } from '@/i18n'

const PAGE_INFO = {
  [ROUTES.DASHBOARD]: {
    title: t('page.dashboard.title'),
    description: t('page.dashboard.description'),
  },
  [ROUTES.MEAL_PLAN]: {
    title: t('page.mealPlan.title'),
    description: t('page.mealPlan.description'),
  },
  [ROUTES.DINING]: {
    title: t('page.dining.title'),
    description: t('page.dining.description'),
  },
  [ROUTES.LOG]: {
    title: t('page.log.title'),
    description: t('page.log.description'),
  },
  [ROUTES.SCHEDULE]: {
    title: t('page.schedule.title'),
    description: t('page.schedule.description'),
  },
  [ROUTES.PROFILE]: {
    title: t('page.profile.title'),
    description: t('page.profile.description'),
  },
  [ROUTES.TRENDS]: {
    title: t('page.trends.title'),
    description: t('page.trends.description'),
  },
  [ROUTES.WEIGHT]: {
    title: t('page.weight.title'),
    description: t('page.weight.description'),
  },
  [ROUTES.ABOUT]: {
    title: t('page.about.title'),
    description: t('page.about.description'),
  },
  [ROUTES.HELP]: {
    title: t('page.help.title'),
    description: t('page.help.description'),
  },
}

function PageHeader() {
  const { pathname } = useLocation()
  const pagePath = pathname.replace(/\/+$/, '') || ROUTES.DASHBOARD
  const info = PAGE_INFO[pagePath] || {
    title: t('page.notFound.title'),
    description: t('page.notFound.description'),
  }
  usePageTitle(
    info.title,
    PAGE_INFO[pagePath] ? pagePath : undefined,
    PAGE_INFO[pagePath] ? info.description : undefined,
  )
  const date = formatDate(new Date(), {
    timeZone: todayTimezone(),
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  return (
    <header className="app__header">
      <div className="app__heading">
        <p className="app__brand">
          {APP_NAME}
          <span className="app__brand-dot" aria-hidden="true" />
        </p>
        {/* tabIndex lets App move focus here after navigation, for screen readers. */}
        <h1 id="page-title" tabIndex={-1}>
          {info.title}
        </h1>
        <p className="app__description">{info.description}</p>
      </div>
      <div className="app__header-actions">
        <Link to={ROUTES.DINING} className="app__food-search">
          <AppIcon name="search" size={19} />
          <span className="app__food-search-label">Find campus food</span>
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

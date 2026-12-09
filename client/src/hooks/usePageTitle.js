import { useEffect } from 'react'
import { APP_NAME, SITE_ORIGIN } from '@/utils/constants'

function setHeadValue(selector, attribute, value) {
  document.head.querySelector(selector)?.setAttribute(attribute, value)
}

/**
 * Give each screen its own tab title, e.g. "Log Food · Campus Nutrition Planner",
 * and, when `path` is given, point the canonical link and share URL at that page
 * (plan task Q10), so search engines do not treat every page as the home page.
 */
export default function usePageTitle(title, path, description) {
  useEffect(() => {
    const fullTitle = title ? `${title} · ${APP_NAME}` : APP_NAME
    document.title = fullTitle
    setHeadValue('meta[property="og:title"]', 'content', fullTitle)
    if (description) {
      setHeadValue('meta[name="description"]', 'content', description)
      setHeadValue('meta[property="og:description"]', 'content', description)
    }
    if (path) {
      const url = SITE_ORIGIN + path
      setHeadValue('link[rel="canonical"]', 'href', url)
      setHeadValue('meta[property="og:url"]', 'content', url)
    }
  }, [title, path, description])
}

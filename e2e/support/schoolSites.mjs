// The test API never contacts a real school website (AGENT_NOTES issue 99).
// Before, the server's planner fetched Pacific's live menu during e2e runs, so
// tests depended on that site being up and on what it served that day, and CI
// sent it traffic. Now Pacific's pages are built from the synthetic test menu,
// in the shape of the real Bon Appétit page (see server/tests/dining.test.js),
// and every other outside address is refused.
import { addDays, testMenu } from './testMenu.mjs'

const PACIFIC_HOST = 'pacific.cafebonappetit.com'

/** A Bon Appétit cafe page for one date, built from testMenu(date). */
function bonAppetitPage(sourceUrl, date) {
  const menu = testMenu(date)
  const items = {}
  const dayparts = menu.meals.map((meal) => {
    for (const station of meal.stations) {
      for (const item of station.items) {
        items[item.id] = {
          id: item.id,
          label: item.name,
          description: item.description,
          ingredients: item.ingredients,
          cor_icon: Object.fromEntries(item.labels.map((label, index) => [index + 1, label])),
          nutrition_details: Object.fromEntries(
            item.nutrition.map(({ id, label, value, unit }) => [id, { label, value, unit }]),
          ),
        }
      }
    }
    return {
      id: meal.id,
      label: meal.name,
      time_formatted: meal.hours,
      stations: meal.stations.map((station) => ({
        id: station.id,
        label: station.name,
        items: station.items.map((item) => item.id),
      })),
    }
  })
  const hours = menu.hours.daily
    .map(
      (row) =>
        `<li><span class="pull-left">${row.name}</span><span class="pull-right">${row.hours}</span></li>`,
    )
    .join('')
  const days = Array.from({ length: 15 }, (_, index) => addDays(date, index - 1))
    .map((day) => `<a href="${sourceUrl}${day}/">${day}</a>`)
    .join('')
  const script = [
    `Bamco.menu_items = ${JSON.stringify(items)};`,
    ...dayparts.map((part) => `Bamco.dayparts['${part.id}'] = ${JSON.stringify(part)};`),
  ].join('')
  return `<section id="cafe-hours"><ul class="site-panel__cafeinfo-hours">${hours}</ul></section><div id="site-panel__cafenav-popup--days">${days}</div><script>${script}</script>`
}

/**
 * A fetch for the server: local addresses (the AI stand-in) go through, Pacific's
 * menu pages are answered from the test menu, and anything else gets a 503.
 */
export function offlineFetch(realFetch) {
  return async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    if (['127.0.0.1', 'localhost'].includes(url.hostname)) return realFetch(input, init)
    const date = url.pathname.match(/\/(\d{4}-\d{2}-\d{2})\/$/)?.[1]
    if (url.hostname === PACIFIC_HOST && date) {
      if (process.env.E2E_LOG_SCHOOL_PAGES) console.log(`e2e: served the test menu for ${date}`)
      const sourceUrl = url.href.slice(0, url.href.length - `${date}/`.length)
      return new Response(bonAppetitPage(sourceUrl, date), {
        headers: { 'Content-Type': 'text/html; charset=UTF-8' },
      })
    }
    console.warn(`e2e: refused an outside request to ${url.hostname}`)
    return new Response('Outside sites are not contacted in end-to-end tests.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    })
  }
}

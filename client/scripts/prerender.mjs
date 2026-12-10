// Prerendered public pages (plan task Q10). After `vite build`, writes
// dist/<route>.html for each page in the sitemap, with that page's own
// title, description, share tags and canonical link, and a short static
// heading, text and links inside #root for crawlers and link previews. The app
// replaces it when it starts (createRoot clears #root). Netlify serves these
// files before the SPA fallback in _redirects.
//
// Dining menus are left out on purpose: they change daily, and a copy made at
// build time would be stale.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { t } from '../src/i18n/index.js'
import { ROUTES } from '../src/utils/navigation.js'
import { APP_NAME, SITE_ORIGIN } from '../src/utils/constants.js'

const PAGES = [
  ['dashboard', ROUTES.DASHBOARD],
  ['dining', ROUTES.DINING],
  ['mealPlan', ROUTES.MEAL_PLAN],
  ['log', ROUTES.LOG],
  ['schedule', ROUTES.SCHEDULE],
  ['trends', ROUTES.TRENDS],
  ['help', ROUTES.HELP],
  ['about', ROUTES.ABOUT],
  ['privacy', ROUTES.PRIVACY],
]

export const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Replaces the value of one attribute in the first tag matching `pattern`. */
function setAttribute(html, pattern, attribute, value) {
  const tag = html.match(pattern)
  if (!tag) throw new Error(`prerender: no tag for ${pattern}`)
  const next = tag[0].replace(new RegExp(`${attribute}="[^"]*"`), `${attribute}="${escape(value)}"`)
  return html.replace(tag[0], next)
}

export function prerenderPage(template, key, path) {
  const title = t(`page.${key}.title`)
  const description = t(`page.${key}.description`)
  const fullTitle = path === ROUTES.DASHBOARD ? APP_NAME : `${title} · ${APP_NAME}`
  const url = SITE_ORIGIN + path
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${escape(fullTitle)}</title>`)
  html = setAttribute(html, /<meta\s+name="description"[^>]*>/s, 'content', description)
  html = setAttribute(html, /<meta\s+property="og:title"[^>]*>/s, 'content', fullTitle)
  html = setAttribute(html, /<meta\s+property="og:description"[^>]*>/s, 'content', description)
  html = setAttribute(html, /<meta\s+property="og:url"[^>]*>/s, 'content', url)
  html = setAttribute(html, /<link\s+rel="canonical"[^>]*>/s, 'href', url)
  const links = PAGES.filter(([, other]) => other !== path)
    .map(([other, href]) => `<li><a href="${href}">${escape(t(`page.${other}.title`))}</a></li>`)
    .join('')
  const body =
    `<div class="prerender"><p class="prerender__app">${escape(APP_NAME)}</p>` +
    `<h1>${escape(title)}</h1><p>${escape(description)}</p>` +
    `<nav aria-label="Pages"><ul>${links}</ul></nav></div>`
  if (!html.includes('<div id="root"></div>')) throw new Error('prerender: no empty #root')
  return html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  const template = readFileSync(join(dist, 'index.html'), 'utf8')
  for (const [key, path] of PAGES) {
    const html = prerenderPage(template, key, path)
    // `dining.html` serves /dining with no trailing-slash redirect (Netlify, vite preview).
    const file = path === '/' ? join(dist, 'index.html') : join(dist, `${path.slice(1)}.html`)
    writeFileSync(file, html)
  }
  console.log(`prerendered ${PAGES.length} pages`)
}

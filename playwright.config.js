// End-to-end tests (plan task U10): the built client, served by `vite preview`,
// talking to the real Express API. Dining menus are mocked in the browser
// (e2e/fixtures.js), and tests that touch plan generation mock it themselves, so
// tests never depend on school websites or the Claude API.
//
//   npm run test:e2e            run headless
//   npm run test:e2e -- --ui    debug interactively
//   E2E_ALL_BROWSERS=1 npm run test:e2e -- --project firefox --project webkit
//                               journeys in Firefox and WebKit (after
//                               `npx playwright install firefox webkit`)
//
// The default project uses the installed Google Chrome (GitHub's Ubuntu runners
// include it), so no browser download is needed. Ports differ from `npm run dev` so both can run.
import { defineConfig, devices } from '@playwright/test'

const API_PORT = 5175
const WEB_PORT = 4175
// 127.0.0.1, not localhost: on Windows `localhost` can resolve to IPv6 first, and
// under parallel load Firefox then intermittently reported connection refused.
const HOST = '127.0.0.1'
const baseURL = `http://${HOST}:${WEB_PORT}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // GitHub's runners have 4 cores; Playwright would use 2. Chrome runs on all 4.
  // Firefox and WebKit are heavier and keep 2 (each has its own job).
  workers: process.env.CI ? (process.env.E2E_ALL_BROWSERS ? 2 : 4) : undefined,
  timeout: 30_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL,
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    // Numbers count up and blocks fade in (design refresh); tests read the
    // settled page, as a student who prefers reduced motion sees it.
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    // Other engines run the user journeys (plan task Q11). Many students use an
    // iPhone, so WebKit stands in for Safari. Install once: npx playwright install firefox webkit
    ...(process.env.E2E_ALL_BROWSERS
      ? [
          {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'] },
            testMatch: /journeys|failures|accounts|features/,
          },
          {
            name: 'webkit',
            use: { ...devices['iPhone 15'] },
            testMatch: /journeys|failures|accounts|features/,
          },
        ]
      : []),
  ],
  webServer: [
    {
      // The real API with a throwaway MongoDB and a local AI stand-in, so accounts
      // and AI plans are tested for free (e2e/support/api-server.mjs). It never
      // reads a real database or AI key: the launcher sets both before the server loads.
      command: 'node e2e/support/api-server.mjs',
      url: `http://${HOST}:${API_PORT}/api/status`,
      reuseExistingServer: !process.env.CI,
      // The first run downloads MongoDB's server program (cached afterwards).
      timeout: 240_000,
      env: {
        PORT: String(API_PORT),
        CLIENT_ORIGIN: baseURL,
        NODE_ENV: 'test',
        // One trusted proxy hop: each test sends its own X-Forwarded-For
        // (e2e/fixtures.js), so rate limits apply per test as they do per visitor.
        TRUST_PROXY: '1',
        // Device sync is off by default; the e2e tests cover it (plan task D2).
        SYNC_ENABLED: 'true',
      },
    },
    {
      command: `npm run build --workspace client && npm run preview --workspace client -- --host ${HOST} --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { API_PROXY_TARGET: `http://${HOST}:${API_PORT}` },
    },
  ],
})

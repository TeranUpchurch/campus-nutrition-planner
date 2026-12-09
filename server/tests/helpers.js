const { once } = require('node:events')

/**
 * Start an Express app on a random local port for one test and stop it after.
 * Returns the base URL, e.g. http://127.0.0.1:53211
 */
async function listen(t, app) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}`
}

/** Run fn with console.error silenced, so expected 500 logs do not clutter test output. */
async function quietErrors(fn) {
  const original = console.error
  console.error = () => {}
  try {
    return await fn()
  } finally {
    console.error = original
  }
}

module.exports = { listen, quietErrors }

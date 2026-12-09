import assert from 'node:assert/strict'
import test from 'node:test'
import { entryScriptOf, reloadForNewBuild } from './staleBuild.js'

const page = (name) =>
  `<!doctype html><html><head><script type="module" crossorigin src="/assets/${name}.js"></script></head></html>`

function setup({ live = page('index-NEW'), fails = false } = {}) {
  let clock = 1_000_000
  const win = {
    reloads: 0,
    history: {
      state: { usr: null, key: 'a', idx: 0 },
      replaceState(state) {
        this.state = state
      },
    },
    location: { reload: () => win.reloads++ },
  }
  const options = {
    win,
    doc: { documentElement: { outerHTML: page('index-OLD') } },
    now: () => clock,
    fetcher: async () => {
      if (fails) throw new TypeError('Load failed')
      return { ok: true, text: async () => live }
    },
  }
  return { win, options, tick: (ms) => (clock += ms) }
}

const settles = (promise) =>
  Promise.race([
    promise.then(
      () => 'resolved',
      () => 'rejected',
    ),
    new Promise((resolve) => setTimeout(() => resolve('pending'), 20)),
  ])

test('finds the main script of a page', () => {
  assert.equal(entryScriptOf(page('index-abc')), '/assets/index-abc.js')
  assert.equal(entryScriptOf('<html></html>'), '')
})

test('a new build reloads once, then lets the error show', async () => {
  const { win, options, tick } = setup()
  const error = new Error('Failed to fetch dynamically imported module')
  assert.equal(await settles(reloadForNewBuild(error, options)), 'pending')
  assert.equal(win.reloads, 1)
  assert.equal(win.history.state.key, 'a', 'router state is kept')
  tick(5000)
  await assert.rejects(reloadForNewBuild(error, options), error)
  assert.equal(win.reloads, 1)
  tick(120000)
  assert.equal(await settles(reloadForNewBuild(error, options)), 'pending')
  assert.equal(win.reloads, 2, 'a later deploy reloads again')
})

test('the same build, leaving the page or offline never reloads', async () => {
  for (const config of [{ live: page('index-OLD') }, { fails: true }, { live: 'Not found' }]) {
    const { win, options } = setup(config)
    await assert.rejects(reloadForNewBuild(new Error('x'), options))
    assert.equal(win.reloads, 0)
  }
})

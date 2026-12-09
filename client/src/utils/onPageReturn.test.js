import assert from 'node:assert/strict'
import test from 'node:test'
import { onPageReturn, pageIsHidden } from './onPageReturn.js'

function setup(minIntervalMs = 60000) {
  let time = 0
  const doc = new EventTarget()
  doc.visibilityState = 'visible'
  const win = new EventTarget()
  let calls = 0
  const stop = onPageReturn(() => calls++, { minIntervalMs, now: () => time, doc, win })
  return {
    doc,
    win,
    stop,
    calls: () => calls,
    advance: (ms) => {
      time += ms
    },
    focus: () => win.dispatchEvent(new Event('focus')),
    show: () => {
      doc.visibilityState = 'visible'
      doc.dispatchEvent(new Event('visibilitychange'))
    },
    hide: () => {
      doc.visibilityState = 'hidden'
      doc.dispatchEvent(new Event('visibilitychange'))
    },
  }
}

test('quick tab switches do not trigger refreshes', () => {
  const page = setup()
  for (let i = 0; i < 20; i++) {
    page.advance(1000)
    page.hide()
    page.show()
    page.focus()
  }
  assert.equal(page.calls(), 0)
})

test('returning after the interval refreshes exactly once', () => {
  const page = setup()
  page.advance(61000)
  page.show()
  page.focus() // the focus that follows the same return is throttled
  assert.equal(page.calls(), 1)
  page.advance(61000)
  page.focus()
  assert.equal(page.calls(), 2)
})

test('events while the page is hidden are ignored', () => {
  const page = setup()
  page.advance(120000)
  page.hide()
  page.focus()
  assert.equal(page.calls(), 0)
  assert.equal(pageIsHidden(page.doc), true)
})

test('unsubscribing removes the listeners', () => {
  const page = setup(0)
  page.stop()
  page.advance(1)
  page.focus()
  page.show()
  assert.equal(page.calls(), 0)
})

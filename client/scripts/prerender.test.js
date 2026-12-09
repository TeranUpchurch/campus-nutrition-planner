import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { escape, prerenderPage } from './prerender.mjs'

const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('each prerendered page has its own title, description, share tags and canonical link', () => {
  const html = prerenderPage(template, 'dining', '/dining')
  assert.match(html, /<title>Campus Dining · Campus Nutrition Planner<\/title>/)
  assert.match(html, /<meta\s+name="description"\s+content="Explore campus meals/)
  assert.match(html, /property="og:url" content="https:\/\/campus-nutrition\.netlify\.app\/dining"/)
  assert.match(html, /rel="canonical" href="https:\/\/campus-nutrition\.netlify\.app\/dining"/)
  assert.match(html, /<div id="root"><div class="prerender">.*<h1>Campus Dining<\/h1>/s)
  // Links to the other public pages, not to itself.
  assert.match(html, /<a href="\/log">Log Food<\/a>/)
  assert.doesNotMatch(html, /<a href="\/dining">/)
})

test('the home page keeps the plain app name as its title', () => {
  const html = prerenderPage(template, 'dashboard', '/')
  assert.match(html, /<title>Campus Nutrition Planner<\/title>/)
})

test('text is escaped', () => {
  assert.equal(escape(`<b>"Tom's" & co</b>`), '&#60;b&#62;&#34;Tom&#39;s&#34; &#38; co&#60;/b&#62;')
})

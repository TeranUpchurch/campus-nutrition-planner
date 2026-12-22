const assert = require('node:assert/strict')
const test = require('node:test')
const { load } = require('cheerio')

// parse5 before 8.1.1 threw a RangeError on two low surrogates in a row
// (GHSA-wp8c-jm64-5g84). cheerio still asks for 7.x, so package.json overrides it:
// drop the override once cheerio itself moves on and this passes without it.
test('a menu page with broken characters is still read', () => {
  const $ = load('<ul><li class="food">Soup \udc00\udc00</li><li class="food">Rice</li></ul>')
  assert.equal($('li.food').last().text(), 'Rice')
})

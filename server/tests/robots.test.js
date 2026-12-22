const assert = require('node:assert/strict')
const test = require('node:test')
const { createDiningService } = require('../src/services/diningService')
const { createRobotsCheck, isAllowed, parseRobots } = require('../src/services/robots')

const allowed = (text, path) => isAllowed(parseRobots(text), path)

test('robots.txt rules: longest match, own group first, wildcards', () => {
  const open = 'User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n'
  assert.equal(allowed(open, '/cafe/hall/2026-12-22/'), true)
  assert.equal(allowed(open, '/wp-admin/x'), false)
  assert.equal(allowed(open, '/wp-admin/admin-ajax.php'), true)
  // What Scripps and Vassar have said since December 2026.
  assert.equal(
    allowed('User-agent: *\r\nDisallow: /\r\nDisallow: /wp-admin/', '/cafe/hall/'),
    false,
  )
  assert.equal(allowed('User-agent: *\nDisallow:\n', '/menu'), true)
  assert.equal(allowed('', '/menu'), true)
  assert.equal(allowed('User-agent: *\nDisallow: /*?date=*', '/menu?date=1'), false)
  assert.equal(allowed('User-agent: *\nDisallow: /*.php$', '/a.php'), false)
  assert.equal(allowed('User-agent: *\nDisallow: /*.php$', '/a.php?x=1'), true)
  assert.equal(allowed('User-agent: OtherBot\nDisallow: /', '/menu'), true)
  const named =
    'User-agent: *\nDisallow:\n\nUser-agent: Foo\nUser-agent: CampusNutritionPlanner\nDisallow: /'
  assert.equal(allowed(named, '/menu'), false)
})

test('robots.txt is read once a day per site, and an unreadable one is asked again in an hour', async () => {
  let time = Date.parse('2026-12-22T12:00:00Z')
  let calls = 0
  let reply = () => new Response('User-agent: *\nDisallow: /')
  const mayRead = createRobotsCheck({
    now: () => new Date(time),
    userAgent: 'test',
    fetchImpl: async () => {
      calls++
      return reply()
    },
  })
  const url = 'https://menus.example.edu/today'
  assert.deepEqual(await Promise.all([mayRead(url), mayRead(url)]), [false, false])
  assert.equal(calls, 1)
  time += 25 * 60 * 60 * 1000
  reply = () => Promise.reject(new Error('connection reset'))
  assert.equal(await mayRead(url), true)
  time += 61 * 60 * 1000
  reply = () => new Response('User-agent: *\nDisallow: /')
  assert.equal(await mayRead(url), false)
  assert.equal(calls, 3)
})

test('a school whose robots.txt says no is not read, even from an older copy', async () => {
  const asked = []
  let robots = 'User-agent: *\nDisallow: /wp-admin/'
  let time = Date.parse('2026-12-22T20:00:00Z')
  const service = createDiningService({
    checkRobots: true,
    log: () => {},
    now: () => new Date(time),
    fetchImpl: async (url) => {
      asked.push(new URL(url).pathname)
      if (String(url).endsWith('/robots.txt')) return new Response(robots)
      return new Response('<html><body><h1>Cafe</h1></body></html>', {
        headers: { 'content-type': 'text/html' },
      })
    },
  })
  await service.getDiningMenu('pacific').catch(() => {})
  assert.equal(asked.length, 2, 'allowed: robots.txt, then the menu')
  robots = 'User-agent: *\nDisallow: /'
  time += 25 * 60 * 60 * 1000
  asked.length = 0
  await assert.rejects(service.getDiningMenu('pacific'), {
    message: /asks apps not to read its menu/,
  })
  assert.deepEqual(asked, ['/robots.txt'])
})

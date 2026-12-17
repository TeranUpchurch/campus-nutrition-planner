export function clockMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}
export function minuteClock(value) {
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
}
export function campusMinute(now, timezone = 'America/Los_Angeles') {
  // Fixed locale on purpose: the parts are parsed, not displayed (see locale.js).
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  return (
    Number(parts.find((part) => part.type === 'hour').value) * 60 +
    Number(parts.find((part) => part.type === 'minute').value)
  )
}

/** Accept explicit AM/PM ranges and unambiguous 24-hour ranges. Never guess ambiguous hours. */
export function serviceWindow(value) {
  if (typeof value !== 'string') return null
  const text = value.toLowerCase().replace(/\./g, '').replace(/[–—]/g, '-')
  if (/closed|unavailable/.test(text)) return null
  const range = text.match(
    /(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s|$)/,
  )
  if (!range) return null
  const [, h1, m1 = '00', ap1, h2, m2 = '00', ap2] = range
  if (Boolean(ap1) !== Boolean(ap2)) return null
  const convert = (hours, minutes, suffix) => {
    const h = Number(hours),
      m = Number(minutes)
    if (m > 59 || (suffix ? h < 1 || h > 12 : h > 23)) return null
    return suffix ? ((h % 12) + (suffix === 'pm' ? 12 : 0)) * 60 + m : h * 60 + m
  }
  const start = convert(h1, m1, ap1),
    end = convert(h2, m2, ap2)
  if (start === null || end === null || end <= start) return null
  // Bare 7-10 is ambiguous; source 07:00-10:00 is explicit 24-hour notation.
  if (!ap1 && !range[0].includes(':')) return null
  return { start, end }
}

function availableMealWindows(window, events, date, settings, currentMinute, reserved = []) {
  const day = new Date(date + 'T12:00:00Z').getUTCDay()
  const blocks = [
    ...events
      .filter((event) => event.days.includes(day))
      .map((event) => ({
        start: clockMinutes(event.startTime) - settings.buffer,
        end: clockMinutes(event.endTime) + settings.buffer,
      })),
    ...reserved,
  ].sort((a, b) => a.start - b.start)
  let start = Math.max(window.start, currentMinute)
  const gaps = []
  for (const block of blocks) {
    if (block.end <= start) continue
    if (block.start >= window.end) break
    if (block.start > start) gaps.push({ start, end: Math.min(block.start, window.end) })
    start = Math.max(start, block.end)
  }
  if (start < window.end) gaps.push({ start, end: window.end })
  return gaps
}

export function freeMealWindow(window, events, date, settings, currentMinute, reserved = []) {
  const gap = availableMealWindows(window, events, date, settings, currentMinute, reserved).find(
    (gap) => gap.end - gap.start >= settings.duration,
  )
  return gap ? { start: gap.start, end: gap.start + settings.duration } : null
}

/** Prefer a complete free slot, then show only free portions; overlap only as a last resort. */
export function mealTimeWindows(window, events, date, settings, currentMinute = 0, reserved = []) {
  const gaps = availableMealWindows(window, events, date, settings, currentMinute, reserved)
  const full = gaps.find((gap) => gap.end - gap.start >= settings.duration)
  if (full)
    return {
      status: 'available',
      segments: [{ start: full.start, end: full.start + settings.duration }],
    }
  let remaining = settings.duration
  const segments = []
  for (const gap of gaps) {
    if (!remaining) break
    const end = Math.min(gap.end, gap.start + remaining)
    segments.push({ start: gap.start, end })
    remaining -= end - gap.start
  }
  if (segments.length) return { status: remaining ? 'short' : 'split', segments }
  const start = Math.max(window.start, currentMinute)
  return start < window.end
    ? {
        status: 'conflict',
        segments: [{ start, end: Math.min(window.end, start + settings.duration) }],
      }
    : { status: 'elapsed', segments: [] }
}

export function mealCategory(name) {
  const value = name.toLowerCase()
  if (value.includes('brunch')) return 'lunch'
  if (value.includes('breakfast')) return 'breakfast'
  if (value.includes('lunch')) return 'lunch'
  if (value.includes('dinner')) return 'dinner'
  if (/snack|late night|late-night/.test(value)) return 'snacks'
  return null
}

const ALLERGENS = {
  dairy: [
    /milk|dairy|lactose|cheese|butter|cream|yogurt|whey|casein/i,
    ['dairy free', 'milk free', 'vegan'],
  ],
  gluten: [/wheat|barley|rye|gluten|semolina|couscous|malt/i, ['gluten free']],
  nuts: [
    /peanut|almond|walnut|cashew|pistachio|pecan|hazelnut|macadamia|brazil nut|tree nut/i,
    ['nut free'],
  ],
  soy: [/\bsoy|soya|edamame|tofu|tempeh|miso/i, ['soy free']],
  eggs: [/\begg|albumin|mayonnaise/i, ['egg free', 'vegan']],
  shellfish: [
    /shrimp|prawn|crab|lobster|clam|mussel|oyster|scallop|shellfish/i,
    ['shellfish free', 'vegan', 'vegetarian'],
  ],
  fish: [
    /\bfish|salmon|tuna|cod\b|anchov|tilapia|trout|sardine/i,
    ['fish free', 'vegan', 'vegetarian'],
  ],
  sesame: [/sesame|tahini/i, ['sesame free']],
}
const AVOID = {
  pork: [
    /pork|bacon|ham\b|prosciutto|lard/i,
    ['pork free', 'vegan', 'vegetarian', 'halal', 'kosher'],
  ],
  alcohol: [/\balcohol|wine|beer|bourbon|rum\b|vodka|brandy/i, ['alcohol free', 'halal']],
  caffeine: [
    /coffee|espresso|caffeine|matcha|green tea|black tea|energy drink/i,
    ['caffeine free'],
  ],
  spicy: [/spicy|chili|chilli|jalape|habanero|sriracha|cayenne|hot sauce/i, ['mild', 'not spicy']],
}
const cleanLabel = (value) => value.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim()

// Diets eligibleFood does not check against source labels.
const UNLABELED_DIETS = ['omnivore', 'flexitarian', 'mediterranean', 'keto']

/** True when eligibleFood needs source labels: any restriction, or a diet checked by label. */
export function filtersByLabel(profile) {
  return profile.restrictions.length > 0 || !UNLABELED_DIETS.includes(profile.dietPreference)
}

/** Positive source labels are required for strict restrictions; ingredient absence is insufficient. */
export function eligibleFood(item, profile) {
  const labels = (item.labels ?? []).map(cleanLabel)
  const has = (...choices) => choices.some((label) => labels.includes(label))
  if (has('information unavailable') && filtersByLabel(profile))
    return { eligible: false, reason: 'Missing dietary information' }
  if (profile.dietPreference === 'vegan' && !has('vegan'))
    return { eligible: false, reason: 'Vegan label required' }
  if (profile.dietPreference === 'vegetarian' && !has('vegan', 'vegetarian'))
    return { eligible: false, reason: 'Vegetarian label required' }
  if (profile.dietPreference === 'pescatarian' && !has('vegan', 'vegetarian', 'pescatarian')) {
    return { eligible: false, reason: 'Pescatarian compatibility is unverified' }
  }
  for (const label of ['halal', 'kosher']) {
    if (profile.dietPreference === label && !has(label))
      return { eligible: false, reason: label + ' label required' }
  }
  if (profile.dietPreference === 'paleo' && !has('paleo'))
    return { eligible: false, reason: 'Paleo compatibility is unverified' }
  const dietConflicts = {
    vegan:
      /\b(chicken|beef|pork|bacon|ham|turkey|fish|salmon|tuna|shrimp|milk|cheese|butter|egg|eggs|honey)\b/i,
    vegetarian: /\b(chicken|beef|pork|bacon|ham|turkey|fish|salmon|tuna|shrimp|shellfish)\b/i,
    pescatarian: /\b(chicken|beef|pork|bacon|ham|turkey)\b/i,
    halal: /\b(pork|bacon|ham|lard|alcohol|wine|beer|bourbon|vodka)\b/i,
    kosher: /\b(pork|bacon|ham|lard|shrimp|crab|lobster|shellfish)\b/i,
  }
  if (
    Object.hasOwn(dietConflicts, profile.dietPreference) &&
    dietConflicts[profile.dietPreference].test(item.ingredients ?? '')
  ) {
    return { eligible: false, reason: 'Conflicting ingredient and dietary information' }
  }
  const text = [item.name, item.ingredients, item.description].join(' ')
  for (const restriction of profile.restrictions) {
    const [conflicts, evidence] = ALLERGENS[restriction] ?? AVOID[restriction] ?? []
    if (!evidence) return { eligible: false, reason: 'Restriction is unverified' }
    if (conflicts.test(text) && !evidence.some((label) => labels.includes(label))) {
      return { eligible: false, reason: 'Conflicting ingredient information' }
    }
    if (!evidence.some((label) => labels.includes(label)))
      return { eligible: false, reason: 'Restriction is unverified' }
    // A positive free-from label plus a contradictory ingredient still needs human verification.
    if (conflicts.test(item.ingredients ?? ''))
      return { eligible: false, reason: 'Conflicting ingredient information' }
  }
  return { eligible: true, reason: '' }
}

export function menuSignature(menu) {
  // Invalidation only; not an authorization or integrity check.
  const text = JSON.stringify([menu.date, menu.hours, menu.meals])
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16)
}

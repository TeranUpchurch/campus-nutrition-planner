/** Today's date in the campus time zone (the app's menus and logs use it). */
export function campusToday(timezone = 'America/Los_Angeles') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date())
}

const nutrition = (calories, protein, carbs, fat) => [
  { id: 'calories', label: 'Calories', value: String(calories), unit: '' },
  { id: 'servingSize', label: 'Serving Size', value: '6', unit: 'oz' },
  { id: 'proteinContent', label: 'Protein', value: String(protein), unit: 'g' },
  { id: 'carbohydrateContent', label: 'Total Carbohydrate', value: String(carbs), unit: 'g' },
  { id: 'fatContent', label: 'Total Fat', value: String(fat), unit: 'g' },
]

const item = (id, name, values, labels = []) => ({
  id,
  name,
  description: '',
  ingredients: '',
  labels,
  nutrition: nutrition(...values),
  price: '',
  sizes: [],
  subStation: '',
})

/**
 * A small synthetic menu in the API's response shape. Synthetic on purpose:
 * no school's real menu is copied into the repository.
 */
export function testMenu(date = campusToday()) {
  const station = (id, name, items) => ({ id, name, note: '', price: '', items })
  return {
    school: { id: 'pacific', name: 'University of the Pacific' },
    cafe: {
      name: 'Test Dining Hall',
      sourceUrl: 'https://example.edu/dining/',
      weeklyMenuUrl: null,
      currentStatus: 'Open',
    },
    timezone: 'America/Los_Angeles',
    date,
    availableDates: [{ date, label: 'Today' }],
    hours: {
      daily: [
        { name: 'Breakfast', hours: '7:00 am - 10:00 am' },
        { name: 'Lunch', hours: '11:00 am - 2:00 pm' },
        { name: 'Dinner', hours: '5:00 pm - 8:00 pm' },
      ],
      weekly: [],
    },
    meals: [
      {
        id: 'b',
        name: 'Breakfast',
        hours: '7:00 am - 10:00 am',
        message: '',
        stations: [
          station('s1', 'Griddle', [
            item('101', 'Test oatmeal', [180, 6, 32, 3], ['Vegan']),
            item('102', 'Test scrambled eggs', [210, 14, 2, 15], ['Egg']),
          ]),
        ],
      },
      {
        id: 'l',
        name: 'Lunch',
        hours: '11:00 am - 2:00 pm',
        message: '',
        stations: [
          station('s2', 'Grill', [
            item('201', 'Test grilled chicken', [280, 42, 0, 11]),
            item('202', 'Test brown rice', [220, 5, 46, 2], ['Vegan']),
          ]),
        ],
      },
      {
        id: 'd',
        name: 'Dinner',
        hours: '5:00 pm - 8:00 pm',
        message: '',
        stations: [
          station('s3', 'Entrees', [
            item('301', 'Test salmon', [360, 34, 0, 22], ['Fish']),
            item('302', 'Test roasted vegetables', [140, 4, 18, 7], ['Vegan']),
          ]),
        ],
      },
    ],
    otherCafes: [],
    sourceUrl: 'https://example.edu/dining/',
    fetchedAt: new Date().toISOString(),
    stale: false,
  }
}

/**
 * Dates relative to the real campus day. The test API checks plan dates against
 * its real clock (a plan date must be today through 14 days ahead), so a test
 * that pins the browser to a fixed date breaks once that date has passed.
 */
export function addDays(date, days) {
  const day = new Date(`${date}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

/** The next Monday on or after `date`. */
export function mondayOnOrAfter(date) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
  return addDays(date, (8 - weekday) % 7)
}

/** The instant when campus clocks read `time` (HH:MM) on `date`, summer or winter. */
export function campusInstant(date, time, timeZone = 'America/Los_Angeles') {
  for (const offset of ['-08:00', '-07:00']) {
    const instant = new Date(`${date}T${time}:00${offset}`)
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(instant)
    if (parts === `${date}, ${time}`) return instant
  }
  throw new Error(`No ${time} on ${date} in ${timeZone}`)
}

/** "Dec 7", as the week view labels a day. */
export function shortDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))
}

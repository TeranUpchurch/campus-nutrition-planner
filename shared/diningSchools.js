export const DINING_SCHOOLS = [
  {
    id: 'pacific',
    name: 'University of the Pacific',
    aliases: ['university of pacific', 'uop'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'The Marketplace',
      sourceUrl: 'https://pacific.cafebonappetit.com/cafe/the-marketplace/',
    },
  },
  {
    id: 'ut-austin',
    name: 'UT Austin',
    aliases: ['ut', 'utexas', 'university of texas at austin', 'the university of texas at austin'],
    timezone: 'America/Chicago',
    cafe: { name: 'J2 Dining', sourceUrl: 'https://hf-foodpro.austin.utexas.edu/foodpro/' },
  },
  {
    id: 'uc-davis',
    name: 'UC Davis',
    aliases: ['ucd', 'university of california davis', 'davis'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'Tercero Dining Commons',
      sourceUrl: 'https://housing.ucdavis.edu/dining/dining-commons/tercero/',
    },
  },
  {
    id: 'ucla',
    name: 'UCLA',
    aliases: ['university of california los angeles'],
    timezone: 'America/Los_Angeles',
    cafe: { name: 'De Neve Dining', sourceUrl: 'https://dining.ucla.edu/de-neve-dining/' },
  },
  {
    id: 'harvard',
    name: 'Harvard University',
    aliases: ['harvard'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Annenberg Hall',
      sourceUrl: 'https://www.dining.harvard.edu/weeks-undergraduate-menus',
    },
  },

  // Added 2026-12-11 (docs/DATA_SOURCES.md). Bon Appétit cafés use the default parser;
  // `source` names the parser for schools that publish structured data.
  {
    id: 'mit',
    name: 'MIT',
    aliases: ['massachusetts institute of technology'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Maseeh Hall',
      sourceUrl: 'https://mit.cafebonappetit.com/cafe/the-howard-dining-hall-at-maseeh/',
    },
  },
  {
    id: 'penn',
    name: 'University of Pennsylvania',
    aliases: ['penn', 'upenn', 'university of penn'],
    timezone: 'America/New_York',
    cafe: {
      name: '1920 Commons',
      sourceUrl: 'https://university-of-pennsylvania.cafebonappetit.com/cafe/1920-commons/',
    },
  },
  {
    id: 'purdue',
    name: 'Purdue University',
    aliases: ['purdue'],
    timezone: 'America/Indiana/Indianapolis',
    cafe: { name: 'Ford Dining Court', sourceUrl: 'https://dining.purdue.edu/menus/Ford/' },
    source: { type: 'purdue', location: 'Ford' },
  },
  {
    id: 'princeton',
    name: 'Princeton University',
    aliases: ['princeton'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Whitman & Butler Colleges',
      sourceUrl: 'https://menus.princeton.edu/dining/_Foodpro/online-menu/',
    },
    source: {
      type: 'princeton',
      locationNum: '08',
      locationName: 'Whitman College & Butler College',
    },
  },
  {
    id: 'uc-berkeley',
    name: 'UC Berkeley',
    aliases: ['berkeley', 'cal', 'ucb', 'university of california berkeley'],
    timezone: 'America/Los_Angeles',
    cafe: { name: 'Crossroads', sourceUrl: 'https://dining.berkeley.edu/menus/' },
    source: { type: 'berkeley', file: 'Crossroads' },
  },
  {
    id: 'umass-amherst',
    name: 'UMass Amherst',
    aliases: ['umass', 'university of massachusetts amherst', 'university of massachusetts'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Worcester Dining Commons',
      sourceUrl: 'https://umassdining.com/locations-menus/worcester/menu',
    },
    source: { type: 'umass', tid: '1' },
  },
  {
    id: 'maryland',
    name: 'University of Maryland',
    aliases: ['umd', 'maryland', 'university of maryland college park'],
    timezone: 'America/New_York',
    cafe: { name: 'Yahentamitsi Dining Hall', sourceUrl: 'https://nutrition.umd.edu/' },
    source: { type: 'maryland', locationNum: '19' },
  },
  {
    id: 'uc-san-diego',
    name: 'UC San Diego',
    aliases: ['ucsd', 'university of california san diego', 'san diego'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: '64 Degrees',
      sourceUrl:
        'https://hdh-web.ucsd.edu/dining/apps/diningservices/Restaurants/Venue_V3?locId=2&locDetID=37&dayNum=0',
    },
    source: { type: 'ucsd', locId: '2', locDetID: '37' },
  },
  {
    id: 'boston-university',
    name: 'Boston University',
    aliases: ['bu', 'boston u'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Warren Towers',
      sourceUrl: 'https://www.bu.edu/dining/location/warren/',
    },
    source: { type: 'bu', location: 'warren' },
  },
  {
    id: 'brown',
    name: 'Brown University',
    aliases: ['brown'],
    timezone: 'America/New_York',
    cafe: { name: 'Sharpe Refectory', sourceUrl: 'https://menus.dining.brown.edu/' },
    source: { type: 'brown', location: 'SHRP' },
  },
  {
    id: 'vassar',
    name: 'Vassar College',
    aliases: ['vassar'],
    timezone: 'America/New_York',
    cafe: { name: 'Gordon Commons', sourceUrl: 'https://vassar.cafebonappetit.com/cafe/gordon/' },
  },
  {
    id: 'wesleyan',
    name: 'Wesleyan University',
    aliases: ['wesleyan'],
    timezone: 'America/New_York',
    cafe: {
      name: 'The Marketplace at Usdan',
      sourceUrl: 'https://wesleyan.cafebonappetit.com/cafe/the-marketplace-at-usdan/',
    },
  },
  {
    id: 'reed',
    name: 'Reed College',
    aliases: ['reed'],
    timezone: 'America/Los_Angeles',
    cafe: { name: 'Commons Café', sourceUrl: 'https://reed.cafebonappetit.com/cafe/commons-cafe/' },
  },
  {
    id: 'macalester',
    name: 'Macalester College',
    aliases: ['macalester', 'mac'],
    timezone: 'America/Chicago',
    cafe: { name: 'Café Mac', sourceUrl: 'https://macalester.cafebonappetit.com/cafe/cafe-mac/' },
  },
  {
    id: 'st-olaf',
    name: 'St. Olaf College',
    aliases: ['st olaf', 'saint olaf', 'stolaf'],
    timezone: 'America/Chicago',
    cafe: { name: 'Stav Hall', sourceUrl: 'https://stolaf.cafebonappetit.com/cafe/stav-hall/' },
  },
  {
    id: 'pitzer',
    name: 'Pitzer College',
    aliases: ['pitzer'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'McConnell Bistro',
      sourceUrl: 'https://pitzer.cafebonappetit.com/cafe/mcconnell-bistro/',
    },
  },
  {
    id: 'scripps',
    name: 'Scripps College',
    aliases: ['scripps'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'Malott Dining Commons',
      sourceUrl: 'https://scripps.cafebonappetit.com/cafe/malott-dining-commons/',
    },
  },
  {
    id: 'whitman',
    name: 'Whitman College',
    aliases: ['whitman'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'Cleveland Commons',
      sourceUrl: 'https://whitman.cafebonappetit.com/cafe/cleveland-commons/',
    },
  },
  {
    id: 'lewis-clark',
    name: 'Lewis & Clark College',
    aliases: ['lewis and clark', 'lewis & clark', 'l&c'],
    timezone: 'America/Los_Angeles',
    cafe: {
      name: 'Fields Dining Room',
      sourceUrl: 'https://lewisandclark.cafebonappetit.com/cafe/fields-dining-room/',
    },
  },
  {
    id: 'willamette',
    name: 'Willamette University',
    aliases: ['willamette'],
    timezone: 'America/Los_Angeles',
    cafe: { name: 'Goudy Commons', sourceUrl: 'https://willamette.cafebonappetit.com/cafe/goudy/' },
  },
  {
    id: 'case-western',
    name: 'Case Western Reserve University',
    aliases: ['case', 'cwru', 'case western'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Leutner Commons',
      sourceUrl: 'https://case.cafebonappetit.com/cafe/leutner-cafe/',
    },
  },
  {
    id: 'emory',
    name: 'Emory University',
    aliases: ['emory'],
    timezone: 'America/New_York',
    cafe: {
      name: 'Dobbs Common Table',
      sourceUrl: 'https://emoryatlanta.cafebonappetit.com/cafe/dobbs-common-table/',
    },
  },
]

export function diningSchool(id) {
  return DINING_SCHOOLS.find((school) => school.id === id)
}

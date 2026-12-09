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
]

export function diningSchool(id) {
  return DINING_SCHOOLS.find((school) => school.id === id)
}

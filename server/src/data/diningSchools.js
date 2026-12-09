const { DINING_SCHOOLS: schools } = require('../../../shared/diningSchools.js')

const DINING_SCHOOLS = Object.fromEntries(schools.map((school) => [school.id, school]))

module.exports = { DINING_SCHOOLS }

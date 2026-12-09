const { Router } = require('express')
const { DINING_SCHOOLS } = require('../data/diningSchools')
const { getDiningMenu, getDiningFood } = require('../services/diningService')
const ApiError = require('../utils/ApiError')

function createDiningRouter({ loadMenu = getDiningMenu, loadFood = getDiningFood } = {}) {
  const router = Router()
  router.get('/dining/schools', (req, res) => {
    res.json({
      schools: Object.values(DINING_SCHOOLS).map(({ id, name, cafe }) => ({ id, name, cafe })),
    })
  })
  router.get('/dining/:schoolId', async (req, res) => {
    if (req.query.date !== undefined && typeof req.query.date !== 'string') {
      throw new ApiError(400, 'Choose one menu date.')
    }
    const menu = await loadMenu(req.params.schoolId, req.query.date)
    res.set('Cache-Control', 'no-store').json(menu)
  })
  router.get('/dining/:schoolId/food', async (req, res) => {
    const { date, meal, station, item } = req.query
    if ([date, meal, station, item].some((value) => typeof value !== 'string' || !value)) {
      throw new ApiError(400, 'Choose a menu date, meal, station, and food.')
    }
    const food = await loadFood(req.params.schoolId, date, meal, station, item)
    res.set('Cache-Control', 'no-store').json(food)
  })
  return router
}

module.exports = createDiningRouter()
module.exports.createDiningRouter = createDiningRouter

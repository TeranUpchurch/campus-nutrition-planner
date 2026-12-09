const { randomUUID } = require('node:crypto')
const { getDiningMenu, campusDate } = require('./diningService')
const { DINING_SCHOOLS } = require('../data/diningSchools')
const { createClaudePlanner } = require('./claudePlanner')
const { normalizePlanningContext } = require('../../../shared/planningContext.js')
const {
  preparePlan,
  aiPlanningContext,
  applyAISelections,
  finishPlan,
} = require('../../../shared/planner.js')
const ApiError = require('../utils/ApiError')

async function within(promise, milliseconds) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((resolve, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new ApiError(504, 'The dining menu is taking too long to load. Please try again.'),
            ),
          milliseconds,
        )
        void resolve
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function createPlanningService({
  loadMenu = getDiningMenu,
  ai = createClaudePlanner(),
  now = () => new Date(),
} = {}) {
  return {
    aiEnabled: ai.enabled,
    async generate(raw, { allowAI = false, signal } = {}) {
      const started = Date.now()
      const school = Object.hasOwn(DINING_SCHOOLS, raw?.schoolId)
        ? DINING_SCHOOLS[raw.schoolId]
        : DINING_SCHOOLS.pacific
      const context = normalizePlanningContext(raw, campusDate(now(), school.timezone))
      const menu = await within(loadMenu(context.schoolId, context.date), 6500)
      const prepared = preparePlan(context, menu, { now: now() })
      let meals = prepared.meals
      let mode = 'rules'
      let notice = !ai.enabled
        ? 'AI is not configured yet. Your plan was created using the published menu and your nutrition goals.'
        : !allowAI
          ? 'Your plan uses the published menu and your goals. Sign in and turn on AI for Claude recommendations.'
          : ''
      if (allowAI && ai.enabled && prepared.meals.some((meal) => !meal.kept)) {
        const remainingMs = 9000 - (Date.now() - started)
        try {
          if (remainingMs < 300) throw new Error('AI_DEADLINE')
          const response = await ai.select(aiPlanningContext(prepared), {
            signal,
            deadlineMs: remainingMs,
          })
          meals = applyAISelections(prepared, response)
          mode = 'claude'
        } catch {
          notice =
            'AI could not finish this time. Your plan was created using the published menu and your nutrition goals.'
        }
      }
      return finishPlan(prepared, { id: randomUUID(), now: now(), mode, notice, meals })
    },
  }
}
module.exports = { createPlanningService }

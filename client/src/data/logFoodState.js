import { MEALS, repeatFoodEntry } from '../../../shared/foodLog.js'
import { logDayFromParam } from './logDay.js'
import { t } from '../i18n/index.js'

/**
 * State of the Log Food page (plan task U11): which date, meal and food source
 * are chosen, the form errors, the status message, the last change that can be
 * undone, and whether an entry is being edited or a recent food logged again.
 *
 * Pure, so it can be unit tested. Saving, removing and focusing fields happen in
 * the component; it dispatches the result here.
 */

const SOURCES = ['common', 'dining', 'manual']

/** `today` and `defaultMeal` are passed in so this module never reads the clock. */
export function initialLogFoodState({ params, today, defaultMeal }) {
  const requestedMeal = params.get('meal')
  const requestedSource = params.get('source')
  return {
    // A link can choose a past day (?date=2026-12-05, plan task M1); otherwise today.
    date: logDayFromParam(params.get('date'), today),
    // A link can choose the meal (?meal=lunch); otherwise it comes from the time of day.
    meal: MEALS.some((item) => item.id === requestedMeal) ? requestedMeal : defaultMeal,
    source: SOURCES.includes(requestedSource) ? requestedSource : 'common',
    errors: {},
    message: '',
    // The last change, so it can be undone: { type: 'add' | 'edit' | 'remove', entry, previous }.
    undo: null,
    editing: null,
    repeating: null,
  }
}

const closeEditor = { editing: null, repeating: null, errors: {} }

function mealName(id) {
  return MEALS.find((item) => item.id === id)?.name.toLowerCase() ?? t('logFood.noMeal')
}

export function logFoodReducer(state, action) {
  switch (action.type) {
    case 'date':
      return { ...state, date: action.date, errors: {}, message: '' }
    case 'meal':
      return { ...state, meal: action.meal, errors: {} }
    case 'errors':
      return { ...state, errors: action.errors }
    case 'source':
      return { ...state, ...closeEditor, source: action.source, message: '' }
    case 'saved':
      return {
        ...state,
        ...closeEditor,
        message: t(state.editing ? 'logFood.updated' : 'logFood.added', {
          name: action.entry.name,
          meal: mealName(action.entry.meal),
        }),
        undo: state.editing
          ? { type: 'edit', entry: action.saved, previous: state.editing }
          : { type: 'add', entry: action.saved },
      }
    case 'copied':
      return {
        ...state,
        undo: { type: 'copy', ids: action.ids, key: action.key },
        message: t('logFood.copied', { count: action.ids.length, day: action.day }),
      }
    // Saved meals and favorites (plan task M7).
    case 'savedLogged':
      return {
        ...state,
        undo: { type: 'logSaved', ids: action.ids, name: action.name },
        message: t('saved.logged', { name: action.name, meal: mealName(state.meal) }),
      }
    case 'savedAdded':
      return {
        ...state,
        undo: { type: 'savedAdd', item: action.item },
        message:
          action.item.kind === 'meal'
            ? t('saved.mealAdded', { name: action.item.name })
            : t('saved.favoriteAdded', { name: action.item.name }),
      }
    case 'savedRemoved':
      return {
        ...state,
        undo: { type: 'savedRemove', item: action.item, index: action.index },
        message: t('saved.removed', { name: action.item.name }),
      }
    case 'removed':
      return {
        ...state,
        ...(state.editing?.id === action.entry.id ? closeEditor : {}),
        undo: { type: 'remove', entry: action.entry },
        message: t('logFood.removed', { name: action.entry.name }),
      }
    case 'undone': {
      const { type, entry, previous, ids } = state.undo ?? {}
      if (!type) return state
      return {
        ...state,
        undo: null,
        message:
          type === 'copy'
            ? t('logFood.copyUndone', { count: ids.length })
            : type === 'logSaved'
              ? t('saved.logUndone', { name: state.undo.name })
              : type === 'savedAdd'
                ? t('saved.addUndone', { name: state.undo.item.name })
                : type === 'savedRemove'
                  ? t('saved.restored', { name: state.undo.item.name })
                  : type === 'add'
                    ? t('logFood.removed', { name: entry.name })
                    : type === 'edit'
                      ? t('logFood.editUndone', { name: previous.name })
                      : t('logFood.restored', { name: entry.name }),
      }
    }
    case 'edit':
      return {
        ...state,
        ...closeEditor,
        editing: action.entry,
        date: action.entry.date,
        meal: action.entry.meal,
        source: action.entry.source,
        message: '',
      }
    case 'cancel':
      return { ...state, ...closeEditor }
    case 'repeat': {
      const meal = state.meal || action.entry.meal
      return {
        ...state,
        ...closeEditor,
        date: action.today,
        meal,
        repeating: repeatFoodEntry(action.entry, action.today, meal),
        message: '',
      }
    }
    default:
      throw new Error(`Unknown Log Food action: ${action.type}`)
  }
}

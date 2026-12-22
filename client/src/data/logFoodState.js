import { MEALS, repeatFoodEntry } from '../../../shared/foodLog.js'
import { logDayFromParam } from './logDay.js'
import { formatNumber } from '../../../shared/locale.js'

/**
 * State of the Log Food page: which date, meal and food source
 * are chosen, the form errors, the status message, the last change that can be
 * undone, and whether an entry is being edited or a recent food logged again.
 *
 * Pure, so it can be unit tested. Saving, removing and focusing fields happen in
 * the component; it dispatches the result here.
 */

const SOURCES = ['common', 'dining', 'manual']

/** `today` and `defaultMeal` are passed in so this module never reads the clock. */
export function initialLogFoodState({ params, today, defaultMeal, entries = [] }) {
  const requestedMeal = params.get('meal')
  const requestedSource = params.get('source')
  // A link can open a logged food for editing (?edit=<id>), as Today's meal cards do.
  const editing = entries.find((entry) => entry.id === params.get('edit'))
  if (editing) {
    return {
      date: editing.date,
      meal: editing.meal,
      source: editing.source,
      errors: {},
      message: '',
      undo: null,
      editing,
      repeating: null,
    }
  }
  return {
    // A link can choose a past day (?date=2026-12-05); otherwise today.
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
  return MEALS.find((item) => item.id === id)?.name.toLowerCase() ?? 'your log'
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
        message: state.editing
          ? `${action.entry.name} updated to ${mealName(action.entry.meal)}.`
          : `${action.entry.name} added to ${mealName(action.entry.meal)}.`,
        undo: state.editing
          ? { type: 'edit', entry: action.saved, previous: state.editing }
          : { type: 'add', entry: action.saved },
      }
    case 'copied':
      return {
        ...state,
        undo: { type: 'copy', ids: action.ids, key: action.key },
        message:
          action.ids.length === 1
            ? `${formatNumber(action.ids.length)} food copied to ${action.day}.`
            : `${formatNumber(action.ids.length)} foods copied to ${action.day}.`,
      }
    // Saved meals and favorites.
    case 'savedLogged':
      return {
        ...state,
        undo: { type: 'logSaved', ids: action.ids, name: action.name },
        message: `${action.name} logged to ${mealName(state.meal)}.`,
      }
    case 'savedAdded':
      return {
        ...state,
        undo: { type: 'savedAdd', item: action.item },
        message:
          action.item.kind === 'meal'
            ? `Saved "${action.item.name}" to your meals.`
            : `${action.item.name} added to favorites.`,
      }
    case 'savedRemoved':
      return {
        ...state,
        undo: { type: 'savedRemove', item: action.item, index: action.index },
        message: `${action.item.name} removed from saved meals and favorites.`,
      }
    case 'removed':
      return {
        ...state,
        ...(state.editing?.id === action.entry.id ? closeEditor : {}),
        undo: { type: 'remove', entry: action.entry },
        message: `${action.entry.name} removed.`,
      }
    case 'undone': {
      const { type, entry, previous, ids } = state.undo ?? {}
      if (!type) return state
      return {
        ...state,
        undo: null,
        message:
          type === 'copy'
            ? ids.length === 1
              ? `Copy undone; ${formatNumber(ids.length)} food removed.`
              : `Copy undone; ${formatNumber(ids.length)} foods removed.`
            : type === 'logSaved'
              ? `${state.undo.name} taken out of your log.`
              : type === 'savedAdd'
                ? `${state.undo.item.name} is no longer saved.`
                : type === 'savedRemove'
                  ? `${state.undo.item.name} is saved again.`
                  : type === 'add'
                    ? `${entry.name} removed.`
                    : type === 'edit'
                      ? `Change to ${previous.name} undone.`
                      : `${entry.name} restored.`,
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
        meal,
        // To the day being viewed, like the one-tap log beside it.
        repeating: repeatFoodEntry(action.entry, state.date, meal),
        message: '',
      }
    }
    default:
      throw new Error(`Unknown Log Food action: ${action.type}`)
  }
}

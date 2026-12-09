/**
 * Moves keyboard focus to the first field marked `aria-invalid="true"` in a
 * form, after React has rendered the error state (AGENT_NOTES issues 50, 78).
 *
 * Screen readers then read that field's label and its linked error message
 * (`aria-describedby`), so every field error does not have to be an alert.
 * Groups such as a `role="radiogroup"` carry `aria-invalid`; focus goes to
 * their first control.
 */
const FOCUSABLE = 'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button'

export function focusFirstInvalid(form, { schedule = requestAnimationFrame } = {}) {
  schedule(() => {
    const invalid = form?.querySelector('[aria-invalid="true"]')
    if (!invalid) return
    const target = invalid.matches(FOCUSABLE) ? invalid : invalid.querySelector(FOCUSABLE)
    target?.focus()
  })
}

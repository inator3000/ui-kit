import type { Directive } from 'vue'

const TEXT_FIELD = 'input:not([type="hidden"]), textarea'
// Where Tab lands in an `NSelect`: the wrapper of its value or of its tags.
// Matched whether or not it is focusable right now: naive-ui gives it its
// `tabindex` after the select's root has rendered (a form that enables the
// select, `filterable` switched on), when the directive does not run again.
const SELECT_TAB_STOP = '.n-base-selection-label, .n-base-selection-tags'

/**
 * The elements that take focus inside a naive-ui control, one per field: the
 * wrapper of a passively activated `NInput` (date and time pickers: Tab lands
 * on the wrapper, its `<input>` stays `tabindex="-1"` until Enter), the text
 * field of any other input, each slider handle, and the wrapper Tab lands on
 * in a select. A filterable select also has a text field, which takes focus
 * once the select is open; it is a text field like any other here.
 */
function focusStops(root: HTMLElement): Element[] {
  const within = (selector: string) => [
    ...(root.matches(selector) ? [root] : []),
    ...root.querySelectorAll(selector),
  ]
  const stops: Element[] = []
  for (const wrapper of within('.n-input')) {
    const fields = [...wrapper.querySelectorAll(TEXT_FIELD)]
    const passive = wrapper.hasAttribute('tabindex') || fields.some(field => field.getAttribute('tabindex') === '-1')
    stops.push(...(passive ? [wrapper] : fields))
  }
  stops.push(...within(TEXT_FIELD).filter(field => !field.closest('.n-input')))
  stops.push(...within('[role="slider"]'))
  stops.push(...within(SELECT_TAB_STOP))
  return stops
}

function name(root: HTMLElement, label: string | null | undefined) {
  if (!label) return
  for (const stop of focusStops(root)) {
    // A bare <div> with aria-label is a generic element, which ARIA does not
    // let carry a name; a group is announced with it, and the text field
    // inside it is announced as part of that group once Enter opens it.
    if (stop.matches(`.n-input, ${SELECT_TAB_STOP}`) && !stop.hasAttribute('role')) stop.setAttribute('role', 'group')
    if (stop.getAttribute('aria-label') !== label) stop.setAttribute('aria-label', label)
  }
}

/**
 * Names the element a keyboard and screen reader land on inside a naive-ui
 * date picker, time picker, slider, select or input. `aria-label` on
 * `NDatePicker`, `NSlider` or `NSelect` lands on an outer `<div>` that never
 * takes focus, so the field is announced without a name.
 *
 * ```vue
 * <n-date-picker v-model:value="watchedOn" type="date" v-focus-label="'Watch date'" />
 * <n-slider v-model:value="rating" :min="1" :max="10" v-focus-label="'Rating'" />
 * <n-select v-model:value="action" :options="actions" filterable v-focus-label="'Batch action'" />
 * ```
 *
 * A picker or select that is disabled when it mounts is named too. An empty
 * label leaves the control as it is.
 */
export const vFocusLabel: Directive<HTMLElement, string | null | undefined> = {
  mounted: (el, binding) => name(el, binding.value),
  updated: (el, binding) => name(el, binding.value),
}

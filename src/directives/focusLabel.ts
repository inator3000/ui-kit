import type { Directive } from 'vue'

const TEXT_FIELD = 'input:not([type="hidden"]), textarea'
// Where Tab lands in an `NSelect`: the wrapper of its value or of its tags,
// whether or not it is focusable right now (a disabled select has no
// `tabindex` until its form enables it).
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

function set(element: Element, attribute: string, value: string) {
  if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value)
}

/**
 * A select's Tab stop is announced as what it is: a combobox, open or closed,
 * whose value is the chosen option. A named group would be read with its
 * name alone, and the choice would go unheard. naive-ui's arrow sits in an
 * element it calls an image named "loading" at all times; left audible, it
 * would be read as part of every value.
 */
function describeSelect(stop: Element) {
  const selection = stop.closest('.n-base-selection')
  set(stop, 'role', 'combobox')
  set(stop, 'aria-haspopup', 'listbox')
  set(stop, 'aria-expanded', String(Boolean(selection?.classList.contains('n-base-selection--active'))))
  set(stop, 'aria-disabled', String(Boolean(selection?.classList.contains('n-base-selection--disabled'))))
  for (const arrow of stop.querySelectorAll('.n-base-loading')) set(arrow, 'aria-hidden', 'true')
  // The filter's text field is announced when focus is in it, under the same
  // name. Until then it would be read as part of the value: "Fruit Apple".
  for (const field of stop.querySelectorAll(TEXT_FIELD)) {
    if (field === document.activeElement) field.removeAttribute('aria-hidden')
    else set(field, 'aria-hidden', 'true')
  }
}

function name(root: HTMLElement, label: string | null | undefined) {
  if (!label) return
  for (const stop of focusStops(root)) {
    if (stop.matches(SELECT_TAB_STOP)) describeSelect(stop)
    // A bare <div> with aria-label is a generic element, which ARIA does not
    // let carry a name; a group is announced with it, and the text field
    // inside it is announced as part of that group once Enter opens it.
    else if (stop.matches('.n-input') && !stop.hasAttribute('role')) stop.setAttribute('role', 'group')
    set(stop, 'aria-label', label)
  }
}

type Named = { label: string | null | undefined, observer: MutationObserver, refresh: () => void }
const named = new WeakMap<HTMLElement, Named>()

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
 *
 * naive-ui redraws the inside of a control on its own (a select that opens,
 * is enabled by its form or becomes filterable), without the element that
 * carries the directive updating: the control is watched, so the name and a
 * select's state follow.
 */
export const vFocusLabel: Directive<HTMLElement, string | null | undefined> = {
  mounted(el, binding) {
    const refresh = () => name(el, state.label)
    const state: Named = { label: binding.value, observer: new MutationObserver(refresh), refresh }
    named.set(el, state)
    refresh()
    state.observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    el.addEventListener('focusin', refresh)
    el.addEventListener('focusout', refresh)
  },
  updated(el, binding) {
    const state = named.get(el)
    if (state) state.label = binding.value
    name(el, binding.value)
  },
  unmounted(el) {
    const state = named.get(el)
    if (!state) return
    state.observer.disconnect()
    el.removeEventListener('focusin', state.refresh)
    el.removeEventListener('focusout', state.refresh)
    named.delete(el)
  },
}

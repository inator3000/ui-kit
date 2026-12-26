import type { ObjectDirective } from 'vue'

// A one-line label cut short with an ellipsis (a workspace's long name)
// says itself whole in a tooltip. As the pointer comes over it, `title` is
// its text when it does not fit, and none when it does (a name that fits
// needs no tooltip). `v-cut-title` on the cut element itself;
// `v-cut-title="'.ik-button__label'"` on an ancestor measures that child and
// puts the tooltip on the ancestor; `false` leaves the element's title alone
// (a disabled menu row says its reason there). The element's text stays its
// accessible name: the ellipsis is only drawn.

/** Whether an element's content is wider than its box: drawn cut short. */
export const isCut = (element: Element | null | undefined): boolean => !!element && element.scrollWidth > element.clientWidth

type CutTitle = string | boolean | undefined

/**
 * For a box whose content is an application's own (a `DataTable` cell's
 * slot): the tooltip is the text of what is cut in it, the box itself or the
 * first part of its content that ends in "…" on its own.
 */
export const vCutTitleWithin: ObjectDirective<HTMLElement, undefined> = {
  mounted(element) {
    element.addEventListener('pointerenter', onEnterWithin)
  },
  beforeUnmount(element) {
    element.removeEventListener('pointerenter', onEnterWithin)
  },
}

function onEnterWithin(event: Event) {
  const element = event.currentTarget as HTMLElement
  // Text hidden for a screen reader alone is a pixel wide: no cut of the eye's.
  const cut = [element, ...element.querySelectorAll('*')].find(part => part.clientWidth > 1 && isCut(part) && part.textContent?.trim())
  if (cut) element.title = cut.textContent?.trim() ?? ''
  else element.removeAttribute('title')
}

const values = new WeakMap<HTMLElement, CutTitle>()
// The tooltip it last set: turned off, it takes away only that one, not a
// title the element has been given since (an `ActionMenu`'s own `title`).
const set = new WeakMap<HTMLElement, string>()

function sync(element: HTMLElement) {
  const value = values.get(element)
  if (value === false) return
  const measured = typeof value === 'string' ? element.querySelector(value) : element
  const text = measured?.textContent?.trim() ?? ''
  if (text && isCut(measured)) {
    element.title = text
    set.set(element, text)
  } else {
    element.removeAttribute('title')
    set.delete(element)
  }
}

function onEnter(event: Event) {
  sync(event.currentTarget as HTMLElement)
}

export const vCutTitle: ObjectDirective<HTMLElement, CutTitle> = {
  mounted(element, { value }) {
    values.set(element, value)
    element.addEventListener('pointerenter', onEnter)
  },
  updated(element, { value, oldValue }) {
    values.set(element, value)
    // Turned off: a tooltip it set is not left behind.
    if (value === false && oldValue !== false) {
      if (set.has(element) && element.title === set.get(element)) element.removeAttribute('title')
      set.delete(element)
    }
  },
  beforeUnmount(element) {
    element.removeEventListener('pointerenter', onEnter)
    values.delete(element)
    set.delete(element)
  },
}

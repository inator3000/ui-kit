import { computed, type ComputedRef } from 'vue'

/**
 * A control is a box around a native element: `class` and `style` from the
 * application belong on the box (a width, a margin, a class to find it by),
 * everything else (`aria-label`, `name`, `autofocus`, `id`) on the element a
 * keyboard and a screen reader land on.
 */
export function splitAttrs(attrs: Record<string, unknown>): {
  root: ComputedRef<Record<string, unknown>>
  input: ComputedRef<Record<string, unknown>>
} {
  return {
    root: computed(() => ({ class: attrs.class, style: attrs.style })),
    input: computed(() => {
      const { class: _class, style: _style, ...rest } = attrs
      return rest
    }),
  }
}

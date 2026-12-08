// A fixture's brand colour, as a v2 AppScaffold sets it from `brand`:
// `--color-brand`, `--color-brand-hover` and `--color-brand-pressed` on the
// element the page is drawn in. `Frame` is the plain block the page sits in
// (the place naive's NConfigProvider took in the fixtures before 3.0.0).
import { h } from 'vue'

export function brandCssVars({ primary, primaryHover, primaryPressed }) {
  return { '--color-brand': primary, '--color-brand-hover': primaryHover, '--color-brand-pressed': primaryPressed }
}

export const Frame = {
  name: 'Frame',
  setup: (_, { slots }) => () => h('div', slots.default?.()),
}

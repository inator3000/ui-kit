// The two floating page actions on a phone, for floating-action-tint.test.mjs:
// the v2 PageAction, over a page with a card under it.
// `window.setDisabled(on)` disables it.
import { createApp, h, ref } from 'vue'
import { Card, CardContent, PageAction, PageHeader, PageShell } from '../../dist/v2.js'
import { Frame, brandCssVars } from '../support/brand.mjs'

const theme = brandCssVars({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const disabled = ref(false)
window.setDisabled = (on) => { disabled.value = on }
// On the root, as an application sets them: the floating buttons live on the body.
for (const [name, value] of Object.entries(theme)) document.documentElement.style.setProperty(name, value)

createApp({
  setup() {
    return () => h(Frame, null, () =>
      h('div', { style: { minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
        h(PageShell, null, () => [
          h(PageHeader, { title: 'Things' }, { actions: () => h(PageAction, { label: 'Add thing', disabled: disabled.value }) }),
          h(Card, null, () => h(CardContent, null, () => 'A row the button floats over.')),
        ]),
      ]),
    )
  },
}).mount('#app')

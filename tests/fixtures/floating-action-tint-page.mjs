// The two floating page actions on a phone, for floating-action-tint.test.mjs:
// the v2 PageAction and the root FloatingActionButton, over a page with a
// card under them. `window.setDisabled(on)` disables both.
import { createApp, h, ref } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { FloatingActionButton, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, PageAction, PageHeader, PageShell } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const disabled = ref(false)
window.setDisabled = (on) => { disabled.value = on }
// On the root, as an application sets them: the floating buttons live on the body.
for (const [name, value] of Object.entries(inatorBrandCssVars(theme))) document.documentElement.style.setProperty(name, value)

createApp({
  setup() {
    return () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
      h('div', { style: { minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
        h(PageShell, null, () => [
          h(PageHeader, { title: 'Things' }, { actions: () => h(PageAction, { label: 'Add thing', disabled: disabled.value }) }),
          h(Card, null, () => h(CardContent, null, () => 'A row the button floats over.')),
        ]),
        h(FloatingActionButton, { label: 'Add place', disabled: disabled.value }),
      ]),
    )
  },
}).mount('#app')

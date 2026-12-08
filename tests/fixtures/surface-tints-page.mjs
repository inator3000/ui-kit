// Tints over the surface they sit on, for surface-tints-layout.test.mjs: a
// primary v2 Button on the canvas, on a card and on a raised panel (a
// modal's colour); a v2 ToggleField on a card.
import { createApp, h, ref } from 'vue'
import { Button, Card, CardContent, ToggleField } from '../../dist/v2.js'
import { Frame, brandCssVars } from '../support/brand.mjs'

const theme = brandCssVars({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const buttons = id => [
  h(Button, { id: `${id}-v2`, variant: 'primary' }, () => 'Save'),
]

createApp({
  setup() {
    const on = ref(false)
    return () => h(Frame, null, () =>
      h('div', { id: 'canvas', style: { ...theme, padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)', display: 'grid', gap: '16px', alignContent: 'start', width: '420px' } }, [
        h('div', { style: { display: 'flex', gap: '8px' } }, buttons('canvas')),
        h(Card, { id: 'card' }, () => h(CardContent, null, () => [
          h('div', { style: { display: 'flex', gap: '8px' } }, buttons('card')),
          h('div', { style: { display: 'grid', gap: '8px', marginTop: '12px' } }, [
            h(ToggleField, { id: 'toggle-v2', label: 'Notify', modelValue: on.value, 'onUpdate:modelValue': value => { on.value = value } }),
          ]),
        ])),
        h('div', { id: 'raised', style: { padding: '16px', borderRadius: '14px', background: 'var(--color-surface-raised)', display: 'flex', gap: '8px' } }, buttons('raised')),
      ]),
    )
  },
}).mount('#app')

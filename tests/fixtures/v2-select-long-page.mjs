// Selects in a narrow place, for v2-select-long-layout.test.mjs: a long
// chosen value in a 160px box above a short one, the same long value in a
// 160px Field, and a list whose options are longer than the box.
import { createApp, h, ref } from 'vue'
import { Field, Select } from '../../dist/v2.js'

const options = [
  { value: 'brother', label: 'Label maker 29 × 90 mm · Brother DK-11201' },
  { value: 'avery', label: 'A4 3 × 8 · Avery L7159 · 63.5 × 33.9 mm' },
  { value: 'short', label: 'A4' },
]

// A phone lays the page out at its own width (the test opens one).
document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width' }))

createApp({
  setup() {
    const long = ref('brother')
    const short = ref('short')
    window.fixture = { options }
    const select = (id, model) => h(Select, { id, modelValue: model.value, 'onUpdate:modelValue': v => { model.value = v }, options })
    return () => h('div', { style: { padding: '16px', display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'flex-start', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
      h('div', { id: 'box-long', style: { width: '160px' } }, [select('long', long)]),
      h('div', { id: 'box-short', style: { width: '160px' } }, [select('short', short)]),
      h('div', { id: 'box-field', style: { width: '160px' } }, [h(Field, { label: 'Labels' }, () => select('field', long))]),
    ])
  },
}).mount('#app')

// v2 Sliders for v2-slider-browser.test.mjs: movieinator's rating (0–10 by
// 0.5 in a Field, marks 0, 5 and 10 labelled, a spoken value), one with no
// value yet named by aria-label, and a disabled one. The rating's Field shows
// an error below 1. `window.values` holds
// the models.
import { createApp, h, reactive } from 'vue'
import { Field, Slider } from '../../dist/v2.js'

document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))
const values = reactive({ rating: 7, volume: null, locked: 30 })
const emits = reactive({ volume: 0 })
window.values = values
window.emits = emits

createApp({
  render: () => h('div', { style: 'width: 400px; padding: 24px; display: grid; gap: 16px' }, [
    h(Field, { label: 'Rating', error: values.rating < 1 ? 'Rate it 1 or more' : '' }, () => h(Slider, {
      id: 'rating',
      modelValue: values.rating,
      'onUpdate:modelValue': (value) => { values.rating = value },
      min: 0,
      max: 10,
      step: 0.5,
      marks: [{ value: 0, label: '0' }, { value: 5, label: '5' }, { value: 10, label: '10' }, 2.5, 7.5],
      valueText: value => `${value} out of 10`,
    })),
    h(Slider, {
      id: 'volume',
      'aria-label': 'Volume',
      modelValue: values.volume,
      'onUpdate:modelValue': (value) => { values.volume = value; emits.volume += 1 },
    }),
    h(Slider, { id: 'locked', 'aria-label': 'Locked', modelValue: values.locked, disabled: true }),
  ]),
}).mount('#app')

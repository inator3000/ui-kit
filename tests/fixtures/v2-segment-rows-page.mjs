// v2 SegmentedPickers on more than one row, for v2-segment-rows-browser.test.mjs:
// a date's six qualifiers (familyinator's Edit marriage) three to a row at
// any width (#columns), three to a row only at a phone's width (#phone),
// and small, two to a row (#small). The models are on `window.models`.
import { createApp, h, reactive } from 'vue'
import { SegmentedPicker } from '../../dist/v2.js'

const qualifiers = [
  { value: 'exact', label: 'Exact' },
  { value: 'about', label: 'About' },
  { value: 'before', label: 'Before' },
  { value: 'after', label: 'After' },
  { value: 'between', label: 'Between' },
  { value: 'range', label: 'From–to' },
]
const models = reactive({ columns: 'between', phone: 'between', small: 'after' })
window.models = models
const app = document.createElement('div')
app.style.cssText = 'display: grid; gap: 16px; width: min(100%, 560px); box-sizing: border-box; padding: 16px'
document.body.append(app)
const picker = (id, props) => h(SegmentedPicker, {
  id, ariaLabel: 'Qualifier', options: qualifiers, ...props,
  modelValue: models[id], 'onUpdate:modelValue': (value) => { models[id] = value },
})
createApp({
  render: () => [
    picker('columns', { columns: 3 }),
    picker('phone', { phoneColumns: 3 }),
    picker('small', { size: 'small', columns: 2 }),
  ],
}).mount(app)

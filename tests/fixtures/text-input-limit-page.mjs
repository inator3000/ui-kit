// v2 TextInputs with `maxlength` 10, for v2-text-input-limit-browser.test.mjs:
// one in a Field with a help line under it, as an application puts one
// (`#name`, its value in `window.value()`), and one bare (`#bare`).
import { createApp, h, ref } from 'vue'
import { Field, TextInput } from '../../dist/v2.js'

const value = ref('')
const bare = ref('')
window.value = () => value.value
window.bareValue = () => bare.value
const app = document.createElement('div')
app.style.cssText = 'width: 360px; padding: 24px; display: grid; gap: 24px'
document.body.append(app)
createApp({
  render: () => [
    h(Field, { id: 'field', label: 'Name' }, () => [
      h(TextInput, { id: 'name', modelValue: value.value, 'onUpdate:modelValue': (v) => { value.value = v }, maxlength: 10 }),
      h('span', { id: 'help' }, 'pick something memorable'),
    ]),
    h('div', { id: 'bare-box', style: 'display: flex; gap: 8px; align-items: center' }, [
      h(TextInput, { id: 'bare', 'aria-label': 'Bare', modelValue: bare.value, 'onUpdate:modelValue': (v) => { bare.value = v }, maxlength: 10 }),
      h('span', { id: 'after-bare' }, 'next'),
    ]),
  ],
}).mount(app)

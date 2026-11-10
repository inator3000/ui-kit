// Floating fields for v2-floating-field.test.mjs, 320px wide: a username
// (`#f-user`), a revealable password (`#f-pass`) whose error the test sets
// (`window.setError`), a monospace invite with a placeholder of its own
// (`#f-invite`), and a field with a caption too long for its box beside
// the eye (`#f-long`).
import { createApp, h, ref } from 'vue'
import { Field, FormStack, TextInput } from '../../dist/v2.js'

const user = ref('')
const pass = ref('')
const invite = ref('')
const long = ref('')
const error = ref('')
window.setError = (value) => { error.value = value }
window.values = () => ({ user: user.value, pass: pass.value })

createApp({
  render: () => h('div', { style: 'width: 320px; padding: 20px' }, h(FormStack, null, () => [
    h(Field, { id: 'f-user', floating: true, label: 'Username' }, () =>
      h(TextInput, { 'modelValue': user.value, 'onUpdate:modelValue': (v) => { user.value = v }, 'name': 'username' })),
    h(Field, { id: 'f-pass', floating: true, label: 'Password', error: error.value || undefined }, () =>
      h(TextInput, { 'modelValue': pass.value, 'onUpdate:modelValue': (v) => { pass.value = v }, 'name': 'password', 'type': 'password', 'revealable': true })),
    h(Field, { id: 'f-invite', floating: true, label: 'Invite code' }, () =>
      h(TextInput, { 'modelValue': invite.value, 'onUpdate:modelValue': (v) => { invite.value = v }, 'name': 'invite', 'mono': true, 'placeholder': 'WI-XXXX' })),
    h(Field, { id: 'f-long', floating: true, label: 'The password you would like to use from now on' }, () =>
      h(TextInput, { 'modelValue': long.value, 'onUpdate:modelValue': (v) => { long.value = v }, 'name': 'long', 'type': 'password', 'revealable': true })),
  ])),
}).mount('#app')

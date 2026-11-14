// Settings rows with field controls and a button, for
// settings-row-controls-browser.test.mjs: a TextInput (with a Save beside
// it, as General's Name), a ComboBox, a Select, a button, and the same
// button outside any row (#free) for its natural width.
import { createApp, h, ref } from 'vue'
import { Button, ComboBox, Select, SettingsGroup, SettingsRow, TextInput } from '../../dist/v2.js'

const name = ref('Home')
const currency = ref('UAH')
const options = [{ value: 'UAH', label: 'UAH · ₴ · Ukrainian Hryvnia' }, { value: 'EUR', label: 'EUR · € · Euro' }]
createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px' }, [
    h(SettingsGroup, { title: 'Home' }, () => [
      h(SettingsRow, { label: 'Name', description: 'Shown to every member.', id: 'row-name' }, () => h(TextInput, { modelValue: name.value, 'onUpdate:modelValue': v => { name.value = v } })),
      h(SettingsRow, { label: 'Default currency', description: 'New things use it.', id: 'row-currency' }, () => h(ComboBox, { modelValue: currency.value, options, 'aria-label': 'Default currency' })),
      h(SettingsRow, { label: 'Registration', id: 'row-select' }, () => h(Select, { modelValue: 'invite', options: [{ value: 'invite', label: 'Invite only' }], 'aria-label': 'Registration' })),
      h(SettingsRow, { label: 'Contents', id: 'row-button' }, () => h(Button, { size: 'small' }, () => 'Export')),
    ]),
    h(Button, { size: 'small', id: 'free' }, () => 'Export'),
  ]),
}).mount('#app')

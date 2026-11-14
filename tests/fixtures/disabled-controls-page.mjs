// A TextInput, a Select and a ComboBox, each once enabled and once
// disabled, in settings rows on a group's surface, for
// disabled-controls-browser.test.mjs. `window.lightTheme()` sets an
// application's light tokens on the document, as a light theme does.
import { createApp, h } from 'vue'
import { ComboBox, Select, SettingsGroup, SettingsRow, TextInput } from '../../dist/v2.js'

const currencies = [{ value: 'UAH', label: 'UAH · ₴ · Ukrainian Hryvnia' }, { value: 'EUR', label: 'EUR · € · Euro' }]
const modes = [{ value: 'invite', label: 'Invite only' }, { value: 'open', label: 'Open' }]
const rows = disabled => [
  h(SettingsRow, { label: 'Name', id: `${disabled ? 'off' : 'on'}-input` }, () => h(TextInput, { modelValue: 'Home', disabled, 'aria-label': 'Name' })),
  h(SettingsRow, { label: 'Registration', id: `${disabled ? 'off' : 'on'}-select` }, () => h(Select, { modelValue: 'invite', options: modes, disabled, 'aria-label': 'Registration' })),
  h(SettingsRow, { label: 'Default currency', id: `${disabled ? 'off' : 'on'}-combo` }, () => h(ComboBox, { modelValue: 'UAH', options: currencies, disabled, 'aria-label': 'Default currency' })),
]

window.lightTheme = () => {
  const tokens = {
    '--color-surface-0': '#f5f5f7',
    '--color-surface-1': '#ffffff',
    '--color-surface-inset': '#ededf0',
    '--color-surface-raised': '#ffffff',
    '--color-surface-2': '#f1f1f4',
    '--color-border': '#d6d6dc',
    '--color-divider': '#e6e6ea',
    '--inator-color-text-strong': '#1b1b1f',
    '--inator-color-text': '#2c2c31',
    '--inator-color-text-muted': '#55555d',
    '--inator-color-text-dim': '#5e5e67',
    '--inator-color-text-disabled': '#9a9aa2',
  }
  for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
}

// The application's canvas under the groups.
document.body.style.background = 'var(--color-surface-0)'

createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px' }, [
    h(SettingsGroup, { title: 'Enabled' }, () => rows(false)),
    h(SettingsGroup, { title: 'Disabled' }, () => rows(true)),
  ]),
}).mount('#app')

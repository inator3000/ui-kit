// Quiet buttons in a settings row on a card (an application's page card,
// --color-surface-1), the way Account →
// Sign-in methods renders Unlink and Remove, for
// quiet-button-rest-browser.test.mjs: a neutral one, two in the danger tone
// and a disabled one, and two shown as their icon alone (a ⋮, a red ×).
// `window.lightTheme()` sets an application's light
// tokens on the document, as a light theme does.
import { createApp, h } from 'vue'
import { Button, SettingsGroup, SettingsRow } from '../../dist/v2.js'

window.lightTheme = () => {
  const tokens = {
    '--color-surface-0': '#f5f5f7',
    '--color-surface-1': '#ffffff',
    '--color-surface-inset': '#ededf0',
    '--color-surface-raised': '#ffffff',
    '--color-surface-2': '#f1f1f4',
    '--color-border': '#d6d6dc',
    // The light counterpart of the kit's line that shows on its surface:
    // about 1.6:1 on white, as the dark one is on a dark card.
    '--color-border-strong': 'rgba(0, 0, 0, .2)',
    '--color-divider': '#e6e6ea',
    '--inator-color-text-strong': '#1b1b1f',
    '--inator-color-text': '#2c2c31',
    '--inator-color-text-muted': '#55555d',
    '--inator-color-text-dim': '#5e5e67',
    '--inator-color-text-disabled': '#9a9aa2',
  }
  for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
}

document.body.style.background = 'var(--color-surface-0)'

const quiet = (id, label, props = {}) => h(Button, { id, variant: 'quiet', size: 'small', ...props }, () => label)
const glyph = () => h('svg', { viewBox: '0 0 16 16' }, h('circle', { cx: 8, cy: 8, r: 2, fill: 'currentColor' }))
const icon = (id, label, props = {}) => h(Button, { id, variant: 'quiet', size: 'small', iconOnly: true, ariaLabel: label, ...props }, { icon: glyph })

createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 16px auto; padding: 16px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-surface-1)' }, [
    h(SettingsGroup, { title: 'Sign-in methods' }, () => [
      h(SettingsRow, { label: 'Authentik', description: 'Linked as m@example.org' }, () => h('div', { style: 'display: flex; gap: 8px' }, [
        quiet('rename', 'Rename'),
        quiet('unlink', 'Unlink', { tone: 'danger' }),
        quiet('remove', 'Remove', { tone: 'danger' }),
        quiet('off', 'Remove', { tone: 'danger', disabled: true }),
        icon('more', 'More'),
        icon('drop', 'Drop', { tone: 'danger' }),
      ])),
    ]),
  ]),
}).mount('#app')

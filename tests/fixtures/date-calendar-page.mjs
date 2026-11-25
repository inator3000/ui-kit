// DateCalendar on the popup's surface in the kit's dark theme and in a light
// one (an application's light tokens on a wrapper), for
// date-calendar-today-browser.test.mjs and the release previews. In each
// theme one calendar has another day of this month picked (today is only
// marked) and one has today picked. The brand is thinginator3000's.
import { createApp, h } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { DateCalendar, todayKey } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })
const today = todayKey()
const other = `${today.slice(0, 8)}${today.slice(8) === '15' ? '16' : '15'}`

const light = {
  '--inator-color-text-strong': '#1c1c1f',
  '--inator-color-text': '#2e2e33',
  '--inator-color-text-muted': '#5f5f68',
  // The root resolves the --color-text-* aliases; a scope sets them itself.
  '--color-text-strong': '#1c1c1f',
  '--color-text': '#2e2e33',
  '--color-text-muted': '#5f5f68',
  '--color-surface-2': '#ffffff',
  '--color-surface-raised': '#f0f0f2',
  '--color-border': '#d9d9de',
  // thinginator3000's text on its brand fill; the dark theme leaves it to the kit.
  '--color-brand-fg': '#160b02',
}

const panel = (id, picked) => h('div', {
  id,
  class: 'calendar-panel',
  style: { background: 'var(--color-surface-2)', borderRadius: '12px', border: '1px solid var(--color-border)', width: 'max-content' },
}, h(DateCalendar, { modelValue: picked }))

const scheme = (name, vars) => h('section', {
  id: name,
  style: { ...vars, display: 'flex', gap: '16px', padding: '16px', background: name === 'light' ? '#f6f6f8' : 'var(--color-surface-0)', color: 'var(--color-text)' },
}, [panel(`${name}-other`, other), panel(`${name}-today`, today)])

window.calendarToday = today
createApp({
  render: () => h('div', { style: inatorBrandCssVars(theme) }, [scheme('dark', {}), scheme('light', light)]),
}).mount('#app')

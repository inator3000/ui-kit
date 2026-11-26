import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// Preferences as a page of its own (an application's sidebar entry beside
// Settings): its title, the kit's Date and time group with every row, what
// is picked there is what the application writes, and the application's own
// groups after it.
const { PreferencesPage, SettingsGroup, SettingsRow, useDateTimePreferences, disconnectAccountPreferences, formatDate } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  disconnectAccountPreferences()
  const prefs = useDateTimePreferences()
  prefs.date.value = 'auto'
  prefs.timeZone.value = null
  await settle()
  document.body.innerHTML = ''
})

const groupTitles = () => [...document.querySelectorAll('.ik-settings-group')].map(group => group.querySelector('h2, h3, [class*="title"]')?.textContent.trim())

test('the page is titled Preferences and has the Date and time group with its four rows', async () => {
  mounted = mount(PreferencesPage)
  await settle()
  assert.equal(document.querySelector('h1')?.textContent.trim(), 'Preferences')
  // No feature description under the title unless the application gives one.
  assert.equal(document.querySelector('.ik-page-header__description, .ik-page-header p'), null)
  assert.deepEqual(groupTitles(), ['Date and time'])
  const rows = [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => row.textContent)
  for (const label of ['Date format', 'Time', 'First day of the week', 'Time zone'])
    assert.ok(rows.some(text => text.includes(label)), label)
})

test('a date format picked on the page is how the application writes dates', async () => {
  mounted = mount(PreferencesPage)
  await settle()
  const select = document.querySelector('.ik-datetime-prefs select')
  const iso = [...select.options].findIndex(option => /^\d{4}-\d{2}-\d{2}$/.test(option.textContent.trim()))
  assert.ok(iso >= 0, 'an ISO choice')
  select.selectedIndex = iso
  select.dispatchEvent(new window.Event('change'))
  await settle()
  assert.equal(useDateTimePreferences().date.value, 'iso')
  assert.equal(formatDate('2026-11-26'), '2026-11-26')
})

test('the application\'s own groups come after Date and time', async () => {
  mounted = mount({
    render: () => h(PreferencesPage, null, {
      default: () => h(SettingsGroup, { title: 'Scanner' }, () => h(SettingsRow, { label: 'Sound' })),
    }),
  })
  await settle()
  assert.deepEqual(groupTitles(), ['Date and time', 'Scanner'])
})

// An application moving its own preference rows (thinginator's Scanner sound)
// from Settings → Account's `#preferences` to the page passes them in the
// page's `#preferences`: rows of the kit's group, after its date and time rows.
test('#preferences puts the application\'s rows in the Date and time group, after the kit\'s', async () => {
  mounted = mount({
    render: () => h(PreferencesPage, null, {
      preferences: () => h(SettingsRow, { label: 'Scanner sound' }),
    }),
  })
  await settle()
  assert.deepEqual(groupTitles(), ['Date and time'])
  const rows = [...document.querySelectorAll('.ik-datetime-prefs .ik-settings-row')].map(row => row.textContent)
  assert.ok(rows.at(-1).includes('Scanner sound'), rows.at(-1))
  assert.ok(rows.findIndex(text => text.includes('Time zone')) < rows.length - 1)
})

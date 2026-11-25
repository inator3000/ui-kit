// Settings → Account's Preferences group, at a settings page's width, for
// v2-datetime-preferences-layout-browser.test.mjs.
import { createApp, h } from 'vue'
import { DateTimePreferencesGroup } from '../../dist/v2.js'

createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px' }, [h(DateTimePreferencesGroup)]),
}).mount('#app')

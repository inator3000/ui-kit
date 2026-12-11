// A settings group as an account page's profile, for
// settings-group-switches-browser.test.mjs: a plain row (#row-plain), a
// device's notifications (#row-push), a SettingsRow with a Toggle
// (#row-switch), an InlineNotice among the rows (#notice) and a row with a
// Select (#row-select).
import { createApp, h, ref } from 'vue'
import { InlineNotice, PushNotificationsRow, Select, SettingsGroup, SettingsRow, Toggle } from '../../dist/v2.js'

const push = {
  support: 'supported',
  permission: ref('default'),
  subscribed: ref(false),
  busy: ref(false),
  error: ref(''),
  enable: async () => { push.subscribed.value = true },
  disable: async () => { push.subscribed.value = false },
  sendTest: async () => ({ delivered: 1, failed: 0 }),
}
const on = ref(true)
createApp({
  render: () => h('div', { style: 'max-width: 620px; margin: 0 auto; padding: 16px' }, [
    h(SettingsGroup, { title: 'Profile' }, () => [
      h(SettingsRow, { label: 'jordan', id: 'row-plain' }),
      h(PushNotificationsRow, { push, test: true, id: 'row-push' }),
      h(SettingsRow, { label: 'Daily digest', description: 'Once a day.', controlId: 'digest', id: 'row-switch' }, () => h(Toggle, { id: 'digest', modelValue: on.value, 'onUpdate:modelValue': v => { on.value = v } })),
      h(InlineNotice, { tone: 'info', id: 'notice' }, () => 'Turn on notifications on this device to get the digest here.'),
      h(SettingsRow, { label: 'Digest time', id: 'row-select' }, () => h(Select, { modelValue: '09:00', options: [{ value: '09:00', label: '09:00' }], 'aria-label': 'Digest time' })),
    ]),
  ]),
}).mount('#app')

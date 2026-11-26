// Settings → Notifications' events table for
// v2-notification-matrix-browser.test.mjs: the kit's NotificationPreferences
// on a page with a 16px margin each side (a phone's settings page), three
// events with their descriptions and all three channels (In app, Push,
// ntfy with a topic URL), served from memory.
import { createApp, h } from 'vue'
import { NotificationPreferences } from '../../dist/v2.js'

document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' }))

let state = {
  events: [
    { key: 'maintenance.due', label: 'Maintenance due', description: 'An entry\'s day has come.', channels: { inbox: true, push: true, ntfy: false } },
    { key: 'maintenance.overdue', label: 'Maintenance overdue', description: 'An entry is still open the day after its day.', channels: { inbox: true, push: false, ntfy: false } },
    { key: 'maintenance.digest', label: 'Daily maintenance digest', description: 'Once a day per workspace: what is overdue and due today.', channels: { inbox: false, push: false, ntfy: false } },
  ],
  channels: [
    { key: 'inbox', label: 'In app', available: true },
    { key: 'push', label: 'Push', available: true },
    { key: 'ntfy', label: 'ntfy', available: true },
  ],
  quiet_hours: { from: null, to: null, time_zone: 'Europe/Kyiv' },
  ntfy: { url: 'https://ntfy.sh/things-5c1f0d2a9b7e4c3d8a6f', token_set: false },
}
const api = {
  async get() { return state },
  async post() { return { sent: true, error: null } },
  async put(path, body) {
    state = structuredClone(state)
    for (const [key, channels] of Object.entries(body.events ?? {})) {
      Object.assign(state.events.find(event => event.key === key).channels, channels)
    }
    return state
  },
}

createApp({
  render: () => h('div', { style: 'padding: 16px' }, [h(NotificationPreferences, { api })]),
}).mount('#app')

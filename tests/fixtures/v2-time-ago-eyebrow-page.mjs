// v2 TimeAgo and Eyebrow for v2-time-ago-eyebrow-browser.test.mjs: a past
// and a future moment, an empty one with the default and its own
// placeholder, a muted one; an eyebrow in each tone and one as a <span>.
import { createApp, h } from 'vue'
import { Eyebrow, TimeAgo } from '../../dist/v2.js'

const at = offset => new Date(Date.now() + offset).toISOString()
window.fixtureTimes = { past: at(-3 * 3600_000 - 5_000), future: at(2 * 86_400_000 + 60_000) }

createApp({
  render: () => h('div', { style: 'padding: 16px; --color-brand: rgb(255, 122, 26); color: rgb(230, 230, 230); font-size: 15px' }, [
    h('p', h(TimeAgo, { id: 'past', value: window.fixtureTimes.past })),
    h('p', h(TimeAgo, { id: 'future', value: window.fixtureTimes.future, live: false })),
    h('p', h(TimeAgo, { id: 'empty', value: null })),
    h('p', h(TimeAgo, { id: 'never', value: '', placeholder: 'never' })),
    h('p', h(TimeAgo, { id: 'muted', value: window.fixtureTimes.past, muted: true })),
    h(Eyebrow, { id: 'dim' }, () => 'Last 30 days'),
    h(Eyebrow, { id: 'brand', tone: 'brand' }, () => 'Balance'),
    h(Eyebrow, { id: 'muted-eyebrow', tone: 'muted', as: 'span' }, () => 'Owner'),
  ]),
}).mount('#app')

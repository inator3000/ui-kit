// v2 cards whose headers carry an aside, for v2-card-aside.test.mjs: a
// "Today"-like header (a hint and a summary), one with actions too, one
// with the slot, one with a description longer than the line (and one that a phone wraps), one with a long title, one whose
// aside is longer than a phone's line; and a header without one. The column
// is 640px wide, or the page less its padding on a phone.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { CreateOutline } from '@vicons/ionicons5'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardAction, CardContent, CardHeader } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const text = (id, copy) => h(CardContent, null, () => h('p', { id: `${id}-text`, style: { margin: 0, lineHeight: '20px' } }, copy))
const today = '1 drink today · 0.1 L water · ★ 5.0'

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } },
      h('div', { style: { display: 'grid', gap: '14px', alignContent: 'start', maxWidth: '640px' } }, [
        h(Card, { id: 'today' }, () => [
          h(CardHeader, { title: 'Today', hint: 'Mon 9 Nov', aside: today }),
          text('today', 'Espresso · 08:12'),
        ]),
        h(Card, { id: 'week' }, () => [
          h(CardHeader, { title: 'This week', aside: '8 drinks' }, {
            actions: () => h(CardAction, { label: 'Edit week' }, () => h(CreateOutline)),
          }),
          text('week', 'Mon–Sun'),
        ]),
        h(Card, { id: 'slot' }, () => [
          h(CardHeader, { title: 'Streak', aside: 'ignored' }, {
            aside: () => [h('span', { id: 'slot-mark', style: { color: 'rgb(255, 122, 26)' } }, '5'), ' days'],
          }),
          text('slot', 'Since Wednesday'),
        ]),
        h(Card, { id: 'described' }, () => [
          h(CardHeader, { title: 'Most brewed', description: 'Over the last 30 days, counted from the first cup of each morning to the last one before midnight, in the household\'s time zone', aside: '12 cups' }),
          text('described', 'Flat white'),
        ]),
        h(Card, { id: 'daily' }, () => [
          h(CardHeader, { title: 'Today', hint: 'Mon 9 Nov', description: 'Coffee and water so far', aside: today }),
          text('daily', 'Espresso · 08:12'),
        ]),
        h(Card, { id: 'long' }, () => [
          h(CardHeader, { title: 'Patagonia Down Sweater Hoody winter jacket with hood, navy, size L, bought for the trip north', aside: '3 wears · 2 washes' }),
          text('long', 'Worn on the trip.'),
        ]),
        h(Card, { id: 'wordy' }, () => [
          h(CardHeader, { title: 'Diary', aside: '14 drinks this fortnight · 1.4 L of water · ★ 4.6 average over 9 rated cups' }),
          text('wordy', 'Monday'),
        ]),
        h(Card, { id: 'none' }, () => [
          h(CardHeader, { title: 'Today', hint: 'Mon 9 Nov' }),
          text('none', 'Espresso · 08:12'),
        ]),
        h(Card, { id: 'empty-aside' }, () => [
          h(CardHeader, { title: 'Today', hint: 'Mon 9 Nov', aside: '' }),
          text('empty-aside', 'Espresso · 08:12'),
        ]),
      ])),
  ),
}).mount('#app')

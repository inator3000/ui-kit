// v2 cards whose headers carry a hint, for v2-card-hint-sweep.test.mjs,
// which opens this page once per viewport width from 320 to 1920px. The
// docs-site "Aside" example's header (a short title, a date hint, a long
// aside), the same beside a long title, and headers without an aside: a
// short title with a range hint that fits the line, a long title with a
// short hint, and a hint far longer than any line; the range and the flood
// again with a badge, the flood beside an aside, and a three-letter title
// (narrower than the title's floor) with the date and an aside, and a two-letter title
// with an aside and nothing beside it. The first column is the
// page less its padding; `half-*` repeat the first two in a grid that is two
// columns of at least 300px from about 630px up (as an app's dashboard is),
// so the aside wraps at other widths too.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { Card, CardContent, CardHeader } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const text = (id, copy) => h(CardContent, null, () => h('p', { id: `${id}-text`, style: { margin: 0, lineHeight: '20px' } }, copy))
const today = '1 drink today · 0.1 L water · ★ 5.0'
const jacket = 'Patagonia Down Sweater Hoody winter jacket with hood, navy, size L, bought for the trip north'

const flood = 'a hint far longer than any phone\'s or desktop\'s line could hold, to see what is left of the title beside it and that nothing sticks out of the card'

const card = (id, header, copy = 'Espresso · 08:12') => h(Card, { id }, () => [h(CardHeader, header), text(id, copy)])

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
      h('div', { style: { display: 'grid', gap: '14px', alignContent: 'start' } }, [
        card('today', { title: 'Today', hint: 'Mon 9 Nov', aside: today }),
        card('long', { title: jacket, hint: 'Mon 9 Nov', aside: '3 wears · 2 washes' }, 'Worn on the trip.'),
        card('range', { title: 'This week', hint: 'Mon 29 Sep – Sun 5 Oct' }, 'Mon–Sun'),
        card('long-plain', { title: jacket, hint: '3 wears' }, 'Worn on the trip.'),
        card('flood', { title: 'Today', hint: flood }),
        card('badge-range', { title: 'This week', hint: 'Mon 29 Sep – Sun 5 Oct', badge: 'overdue' }, 'Mon–Sun'),
        card('badge-flood', { title: 'Today', hint: flood, badge: 'overdue' }),
        card('aside-flood', { title: 'Today', hint: flood, aside: '3 wears' }),
        card('tea', { title: 'Tea', hint: 'Mon 9 Nov', aside: today }),
        card('go', { title: 'Go', aside: today }),
      ]),
      h('div', { style: { display: 'grid', gap: '14px', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginTop: '14px' } }, [
        card('half-today', { title: 'Today', hint: 'Mon 9 Nov', aside: today }),
        card('half-long', { title: jacket, hint: 'Mon 9 Nov', aside: '3 wears · 2 washes' }, 'Worn on the trip.'),
      ]),
    ]),
  ),
}).mount('#app')

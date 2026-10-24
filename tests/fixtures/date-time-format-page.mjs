// A Settings card for the date and time format beside kit components that
// show times, under naive's dark theme, for date-time-format-browser.test.mjs
// and the release screenshots: a TimeAgo (its tooltip is the full date and
// time) and a MeasurementExplorer whose newest reading was taken at 15:05 UTC.
import { createApp, h } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import {
  DateTimeFormatSettings, MeasurementExplorer, PageShell, TimeAgo, createInatorTheme, inatorBrandCssVars,
} from '../../dist/index.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const weight = {
  id: 'weight', key: 'weight', name: 'Weight', short_name: null, value_type: 'quantity', canonical_unit: 'kg',
  display_unit: 'kg', decimals: 1, origin: 'system', hidden: false, editable: true,
}
const group = {
  id: 'body', key: 'body', name: 'Weight', kind: 'panel', chart_mode: 'primary', origin: 'system', sort_order: 0,
  members: [{ sort_order: 0, is_primary: true, required: true, chart_axis: 'left', definition: weight }],
}
const reading = (id, measuredAt, value) => ({
  id, group_id: 'body', measured_at: measuredAt, source: 'manual',
  values: [{ id: `${id}-weight`, definition_id: 'weight', key: 'weight', value, provenance: 'measured' }],
})
const repository = {
  groups: [group],
  events: [
    reading('w1', '2026-10-22T00:05:00Z', 63.4),
    reading('w2', '2026-10-23T12:05:00Z', 63.1),
    reading('w3', '2026-10-24T15:05:00Z', 62.9),
  ],
}

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } },
      h(PageShell, null, () => [
        h(DateTimeFormatSettings),
        h('p', { id: 'ago', style: { color: 'var(--color-text)' } }, ['Updated ', h(TimeAgo, { value: '2026-10-24T15:05:07Z', live: false })]),
        h(MeasurementExplorer, { repository, initialGroupId: 'body', timezone: 'UTC', allowDelete: false }),
      ]))),
}).mount('#app')

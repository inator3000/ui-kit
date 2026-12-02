// v2 SegmentedPickers with badges, for v2-segment-badge-browser.test.mjs:
// a view switch (Upcoming / Rules / History) whose badges are set by
// `window.badges({ upcoming, rules })` (Upcoming's said as "N overdue",
// Rules' as its figure), and one of icons alone; beside them the Filters
// button with 2 active, as words (#filters) and as the funnel alone
// (#filters-icon), whose count badges the segments' must look like.
import { createApp, h, reactive, ref } from 'vue'
import { FilterToolbar, SegmentedPicker, icons } from '../../dist/v2.js'

// The theme's colour, as AppScaffold sets it from the application's theme.
document.documentElement.style.setProperty('--color-brand', '#7c5cff')
document.documentElement.style.setProperty('--color-brand-fg', '#0b0820')

const badges = reactive({ upcoming: 3, rules: 2 })
const value = ref('upcoming')
window.badges = (next) => Object.assign(badges, next)
window.choose = (next) => { value.value = next }
const app = document.createElement('div')
app.style.cssText = 'display: flex; flex-direction: column; gap: 12px; padding: 24px; width: 360px'
document.body.append(app)
createApp({
  render: () => [
    h(SegmentedPicker, {
      id: 'views', ariaLabel: 'View', modelValue: value.value, 'onUpdate:modelValue': (v) => { value.value = v },
      options: [
        { value: 'upcoming', label: 'Upcoming', badge: badges.upcoming, badgeLabel: `${badges.upcoming} overdue` },
        { value: 'rules', label: 'Rules', badge: badges.rules },
        { value: 'history', label: 'History' },
      ],
    }),
    h(SegmentedPicker, {
      id: 'icons', ariaLabel: 'Layout', iconOnly: true, modelValue: 'rows',
      options: [{ value: 'rows', label: 'Rows', icon: icons.rowsView, badge: 4 }, { value: 'cards', label: 'Cards', icon: icons.cardsView, badge: 0, badgeLabel: 'none overdue' }],
    }),
    h('div', { id: 'filters' }, h(FilterToolbar, { activeCount: 2, filterButton: 'label' }, () => h('span', 'a filter'))),
    h('div', { id: 'filters-icon' }, h(FilterToolbar, { activeCount: 2, filterButton: 'icon' }, () => h('span', 'a filter'))),
  ],
}).mount(app)

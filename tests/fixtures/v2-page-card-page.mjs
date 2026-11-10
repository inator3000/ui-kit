// thinginator3000's last root components beside their v2 replacements, for
// v2-page-card.test.mjs: a search card (DashboardView), a FilterToolbar card
// (ThingsView), a form card (ClassEditorView) and a heading over cards
// (ThingView's "Parts & slots"), each drawn by the root and by v2 with the
// same contents.
import { createApp, h, ref } from 'vue'
import { PageCard, SectionHeader as RootSectionHeader } from '../../dist/index.js'
import {
  Card,
  CardAction,
  CardContent,
  Field,
  FilterToolbar,
  FormStack,
  SearchInput,
  SectionHeader,
  TextInput,
} from '../../dist/v2.js'

const query = ref('')
const name = ref('Server')
const plus = () => h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M12 5v14M5 12h14', stroke: 'currentColor' }))

const search = () => h('form', { role: 'search' }, h(SearchInput, {
  modelValue: query.value, 'onUpdate:modelValue': (value) => { query.value = value }, placeholder: 'Find a thing…',
}))
const toolbar = () => h(FilterToolbar, { search: query.value, 'onUpdate:search': (value) => { query.value = value } }, {
  trailing: () => h('span', { class: 'trailing' }, 'Name ↑'),
})
const form = () => h(FormStack, () => [
  h(Field, { label: 'Name' }, () => h(TextInput, { modelValue: name.value, 'onUpdate:modelValue': (value) => { name.value = value } })),
  h(Field, { label: 'Description', optional: true }, () => h(TextInput, { modelValue: '' })),
])
const headerSlots = { actions: () => [h('span', { class: 'toggle' }, 'List'), h(CardAction, { label: 'Add class' }, plus)] }
const header = { title: 'Parts & slots', hint: '3 installed', size: 'sm' }

const pair = (key, root, v2) => h('div', { class: 'pair', 'data-pair': key }, [
  h('div', { class: 'side root' }, [root()]),
  h('div', { class: 'side v2' }, [v2()]),
])

createApp({
  render: () => h('div', { class: 'pairs' }, [
    pair('search', () => h(PageCard, { compact: true }, search), () => h(Card, () => h(CardContent, { padding: 'compact' }, search))),
    pair('toolbar', () => h(PageCard, { compact: true }, toolbar), () => h(Card, () => h(CardContent, { padding: 'compact' }, toolbar))),
    pair('form', () => h(PageCard, form), () => h(Card, () => h(CardContent, { padding: 'even' }, form))),
    pair('heading', () => h(RootSectionHeader, header, headerSlots), () => h(SectionHeader, header, headerSlots)),
  ]),
}).mount('#app')

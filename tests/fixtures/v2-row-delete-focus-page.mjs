// Rows an application deletes from their ⋮ after the kit's question, for
// v2-row-delete-focus-browser.test.mjs. The kit's own rows with no
// `data-row-id`: a card of three Rows under its CardHeader ("Documents"),
// and two sections ("Picked by hand", "Saved searches"), each a
// SectionHeader over a Card drawn only while it has rows, as Thinginator's
// Lists page is (Saved searches with a "Pinned" card with its own heading
// before it); and the application's own rows, plain elements marked
// `data-row-id` ("Notes"). Delete answers after `window.delay` ms.
import { createApp, h, reactive } from 'vue'
import { ActionMenu, Card, CardHeader, CardRows, ConfirmHost, Row, SectionHeader, useConfirmAction } from '../../dist/v2.js'

const state = reactive({
  documents: ['Manual', 'Receipt', 'Warranty'],
  picked: ['Packing'],
  searches: ['Broken things'],
  notes: ['first', 'second'],
})
window.state = state
window.delay = 0

createApp({
  setup() {
    const confirm = useConfirmAction()
    const remove = async (list, name) => {
      if (!await confirm({ title: `Delete ${name}?`, content: 'It goes for good.', confirmLabel: 'Delete', tone: 'danger' })) return
      await new Promise(resolve => setTimeout(resolve, window.delay))
      state[list] = state[list].filter(one => one !== name)
    }
    const menu = (list, name) => h(ActionMenu, {
      options: [{ key: 'delete', label: 'Delete', tone: 'danger', onSelect: () => void remove(list, name) }],
      variant: 'quiet',
      size: 'small',
      'aria-label': `${name} actions`,
    })
    const row = (list, name) => h(Row, { key: name, onActivate: () => {} }, { default: () => name, actions: () => menu(list, name) })
    // Saved searches has a pinned card first, with its own heading: not the one a removed card's focus goes to.
    const pinned = () => h(Card, () => [h(CardHeader, { title: 'Pinned' }), h(CardRows, () => h(Row, { onActivate: () => {} }, () => 'Everything'))])
    const section = (list, title) => h('section', { class: 'fixture-section' }, [
      h(SectionHeader, { title, size: 'sm' }),
      list === 'searches' ? pinned() : null,
      state[list].length ? h(Card, { class: 'fixture-rows' }, () => h(CardRows, () => state[list].map(name => row(list, name)))) : null,
    ])
    return () => h('main', { style: 'padding: 24px; display: grid; gap: 20px; max-width: 640px' }, [
      h(Card, () => [h(CardHeader, { title: 'Documents' }), h(CardRows, () => state.documents.map(name => row('documents', name)))]),
      section('picked', 'Picked by hand'),
      section('searches', 'Saved searches'),
      h('section', { class: 'fixture-notes' }, [
        h('h2', 'Notes'),
        h('div', state.notes.map(name => h('div', { key: name, 'data-row-id': name, class: 'note' }, [h('span', name), menu('notes', name)]))),
      ]),
      h(ConfirmHost),
    ])
  },
}).mount('#app')
window.ready = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

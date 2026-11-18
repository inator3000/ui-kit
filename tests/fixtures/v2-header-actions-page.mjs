// SectionHeaders of each size and CardHeaders, with and without a hint (a
// description), each drawn bare and with an action (a CardAction, an
// icon-only Button, a Button with a word), for
// v2-header-actions.test.mjs; and a CardAction beside a page header's
// pencil (a quiet round icon-only Button holding a 14px Icon, as
// thinginator's dashboard Customize and Thing page Edit draw it), to
// compare their glyphs and shapes.
import { createApp, h } from 'vue'
import { Button, Card, CardAction, CardContent, CardHeader, Icon, icons, SectionHeader } from '../../dist/v2.js'

const plus = () => h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M12 5v14M5 12h14', stroke: 'currentColor' }))
const actions = {
  none: null,
  card: () => h(CardAction, { label: 'Add class' }, plus),
  icon: () => h(Button, { iconOnly: true, size: 'small', variant: 'quiet', 'aria-label': 'Add' }, { icon: plus }),
  word: () => h(Button, null, () => 'Add'),
}

const headers = []
for (const description of ['', 'What the card is for']) {
  for (const [kind, action] of Object.entries(actions)) {
    headers.push(h('div', { class: 'case', 'data-size': 'card', 'data-hint': description ? 'yes' : 'no', 'data-action': kind },
      h(Card, null, () => [
        h(CardHeader, { title: 'Notes & tags', hint: '2', description }, action ? { actions: action } : {}),
        h(CardContent, null, () => 'Body'),
      ])))
  }
}
// And on a page whose own leading is not the kit's 1.5: the title keeps
// its line, so the actions' box still matches it.
for (const leading of ['', '1.2']) {
  for (const size of ['sm', 'md', 'lg']) {
    for (const hint of ['', '3 installed']) {
      for (const [kind, action] of Object.entries(actions)) {
        headers.push(h('div', { class: 'case', style: leading ? `line-height: ${leading}` : undefined, 'data-size': `${size}${leading && ` leading ${leading}`}`, 'data-hint': hint ? 'yes' : 'no', 'data-action': kind },
          h(SectionHeader, { title: 'Parts & slots', hint, size }, action ? { actions: action } : {})))
      }
    }
  }
}

createApp({
  render: () => h('div', { style: 'padding: 16px' }, [
    ...headers,
    h('div', { id: 'glyphs', style: 'display: flex; gap: 8px' }, [
      h(CardAction, { label: 'Edit' }, () => h(icons.edit)),
      h(Button, { iconOnly: true, variant: 'quiet', shape: 'round', 'aria-label': 'Customize dashboard' }, { icon: () => h(Icon, { name: 'edit', size: 14 }) }),
    ]),
  ]),
}).mount('#app')

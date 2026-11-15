// A ConfirmHost and a button that asks with a rich `body`, for
// v2-confirm-body-browser.test.mjs.
import { createApp, h } from 'vue'
import { ConfirmHost, useConfirmAction } from '../../dist/v2.js'

const confirm = useConfirmAction()
window.answers = []
window.ask = async () => {
  window.answers.push(await confirm({
    title: 'Delete 3 things?',
    content: 'Lamp, Desk and Chair disappear from your things.',
    body: () => [
      h('p', ['These disappear from your things:']),
      h('ul', [h('li', [h('strong', 'Lamp')]), h('li', 'Desk'), h('li', 'Chair')]),
    ],
    confirmLabel: 'Delete',
    tone: 'danger',
  }))
}
window.askPlain = async () => {
  window.answers.push(await confirm({ title: 'Discard?', content: 'Plain words.' }))
}
createApp({ render: () => h(ConfirmHost) }).mount('#app')

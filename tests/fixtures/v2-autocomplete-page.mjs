// ui-kit#442's shape (moneyinator's Merchant in New/Edit transaction): a v2
// AutoComplete in a Field, its suggestions searched "on the server" as the
// text changes (a 40ms wait, `loading` meanwhile). For
// v2-autocomplete-browser.test.mjs. `window.state`: the text, what was told
// (`searches`, `selects`), the form's submits, `modal` (the same field in a
// v2 Modal instead of the page), `held` (the answer waits for `answer()`).
import { createApp, h, reactive } from 'vue'
import { AutoComplete, Field, Modal } from '../../dist/v2.js'

const merchants = ['Silpo', 'Sil Market', 'ATB', 'Novus', 'Auchan']
const state = reactive({ text: '', options: [], loading: false, searches: [], selects: [], submits: 0, modal: false, held: false })
window.state = state
let timer
function search(text) {
  state.searches.push(text)
  clearTimeout(timer)
  if (!text) { state.options = []; state.loading = false; return }
  state.loading = true
  const found = () => {
    state.options = merchants.filter(name => name.toLowerCase().includes(text.toLowerCase())).map(name => ({ label: name, value: name }))
    state.loading = false
  }
  if (state.held) window.answer = found
  else timer = setTimeout(found, 40)
}
const field = () => h(Field, { label: 'Merchant' }, () => h(AutoComplete, {
  id: 'merchant',
  modelValue: state.text,
  'onUpdate:modelValue': (value) => { state.text = value },
  options: state.options,
  loading: state.loading,
  placeholder: 'free text',
  clearable: true,
  onSearch: search,
  onSelect: (value, option) => { state.selects.push([value, option.label]) },
}))

createApp({
  render: () => h('main', { style: 'padding: 16px; width: 360px' }, [
    h('form', { onSubmit: (event) => { event.preventDefault(); state.submits += 1 } }, [field(), h('button', { id: 'save', type: 'submit' }, 'Save')]),
    h('button', { id: 'outside', type: 'button', style: 'margin-top: 200px' }, 'Outside'),
    // Room to scroll the field out of sight.
    h('div', { style: 'height: 2400px' }),
    h(Modal, { show: state.modal, 'onUpdate:show': (value) => { state.modal = value }, title: 'New transaction' }, () => (state.modal ? field() : null)),
  ]),
}).mount('#app')

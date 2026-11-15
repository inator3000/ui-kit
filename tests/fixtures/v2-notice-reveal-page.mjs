// A long form whose save error appears under it, out of view, and a
// dialog whose error appears in its body, for v2-notice-reveal-browser.test.mjs.
import { createApp, h, reactive } from 'vue'
import { GenerateInviteModal, InlineNotice } from '../../dist/v2.js'

const state = reactive({ error: '', plain: '', modalError: '', modal: false })
window.state = state

createApp({
  render: () => h('div', { style: 'padding: 16px; background: #161618' }, [
    h('button', { id: 'save', type: 'button' }, 'Save'),
    h('div', { style: 'height: 2400px' }, 'A long form'),
    state.error ? h(InlineNotice, { id: 'error', tone: 'error', message: state.error, reveal: true }) : null,
    state.plain ? h(InlineNotice, { id: 'plain', tone: 'error', message: state.plain }) : null,
    state.modal ? h(GenerateInviteModal, { error: state.modalError }) : null,
  ]),
}).mount('#app')

// A Toaster and a card toast that holds a live reading, for
// v2-toast-live-browser.test.mjs (fitnessinator's body measurement: a scale's
// weight and phase while it measures, then "Measurement complete").
// `window.start()` raises it (not closable, standing) and keeps its handle
// as `window.handle`; `window.reading` is the state its content reads.
import { createApp, h, reactive } from 'vue'
import { Toaster, clearToasts, showToast, toasts } from '../../dist/v2.js'

const reading = reactive({ weight: null, phase: 'Measuring' })
window.reading = reading
window.fixture = { showToast, clearToasts, toasts }
window.start = () => {
  window.handle = showToast('info', 'Xiaomi scale', {
    title: 'Body measurement',
    duration: 0,
    closable: false,
    content: () => h('p', { class: 'reading', style: { margin: 0 } }, `${reading.weight ?? '—'} kg · ${reading.phase}`),
  })
}

createApp({
  render: () => h('div', { style: { padding: '16px', minHeight: '100vh', background: 'var(--color-surface-0)', color: 'var(--color-text)' } }, [
    h('button', { id: 'elsewhere', type: 'button' }, 'Elsewhere'),
    h(Toaster),
  ]),
}).mount('#app')

// A FloatingPanel over a canvas-like surface, for floating-panel.test.mjs.
// The surface is a fixed box inset from the viewport (as a tree or a radar
// under an app bar); "View" opens the window, as an application's toolbar
// button does. `window.setup({ rows, phone, footer })` re-renders it.
import { createApp, h, nextTick, reactive, ref } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { ActionButton, FloatingPanel, FormSelect, ModalCard, SoftButton } from '../../dist/index.js'

const show = ref(false)
const confirming = ref(false)
let resets = 0
const surface = ref(null)
const state = reactive({ rows: 4, phone: 'sheet', footer: false, size: 'small' })
const sizes = [{ label: 'Small', value: 'small' }, { label: 'Medium', value: 'medium' }, { label: 'Large', value: 'large' }]

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme }, () => [
    h('div', {
      ref: surface,
      id: 'surface',
      style: 'position: fixed; top: 60px; left: 40px; right: 40px; bottom: 20px; background: #20232a',
    }, [
      h('button', {
        id: 'view',
        type: 'button',
        'aria-haspopup': 'dialog',
        'aria-expanded': String(show.value),
        style: 'position: absolute; top: 12px; left: 12px',
        onClick: () => { show.value = !show.value },
      }, 'View'),
      h('button', { id: 'elsewhere', type: 'button', style: 'position: absolute; bottom: 12px; left: 12px' }, 'Elsewhere'),
    ]),
    h(FloatingPanel, {
      show: show.value,
      'onUpdate:show': (value) => { show.value = value },
      title: 'Tree view',
      subtitle: 'Changes apply at once and stay as your view of this archive.',
      width: 520,
      surface: surface.value,
      phone: state.phone,
    }, {
      default: () => [
        h('label', { class: 'field' }, ['Photo size ', h(FormSelect, {
          options: sizes,
          value: state.size,
          ariaLabel: 'Photo size',
          'onUpdate:value': (value) => { state.size = value },
        })]),
        h(SoftButton, { id: 'reset-open', onClick: () => { confirming.value = true } }, { default: () => 'Reset…' }),
        // A modal opened from the window's content, as familyinator's Export image.
        h(ModalCard, {
          show: confirming.value,
          'onUpdate:show': (value) => { confirming.value = value },
          title: 'Reset the view?',
        }, {
          default: () => h('input', { id: 'reset-note', 'aria-label': 'Note' }),
          footer: () => h(ActionButton, { id: 'reset', onClick: () => { resets += 1; confirming.value = false } }, { default: () => 'Reset' }),
        }),
        ...Array.from({ length: state.rows }, (_, index) => h('label', { class: 'field', style: 'display: block; padding: 10px 0' }, [
          `Setting ${index + 1} `,
          h('input', { type: 'checkbox', 'aria-label': `Setting ${index + 1}` }),
        ])),
      ],
      ...(state.footer ? { footer: () => h(ActionButton, { id: 'done', onClick: () => { show.value = false } }, { default: () => 'Done' }) } : {}),
    }),
  ]),
}).mount('#app')

window.setup = async (options = {}) => {
  show.value = false
  confirming.value = false
  await nextTick()
  Object.assign(state, { rows: 4, phone: 'sheet', footer: false, size: 'small' }, options)
  await nextTick()
}
window.size = () => state.size
window.resets = () => resets

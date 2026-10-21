// A content-height bottom ResponsiveDrawer whose body is taller than the
// sheet's cap, with a footer, for sheet-scroll.test.mjs (familyinator's
// "Tree view" sheet, 18748). `window.open()` shows it.
import { createApp, h, nextTick, ref } from 'vue'
import { NConfigProvider, darkTheme } from 'naive-ui'
import { ActionButton, ResponsiveDrawer } from '../../dist/index.js'

const show = ref(false)

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme }, () => h(ResponsiveDrawer, {
    modelValue: show.value,
    'onUpdate:modelValue': (value) => { show.value = value },
    title: 'Tree view',
    placement: 'bottom',
  }, {
    default: () => Array.from({ length: 24 }, (_, index) => h('label', { class: 'field', style: 'display:block;padding:10px 0' }, [
      `Setting ${index + 1} `,
      h('input', { type: 'checkbox', 'aria-label': `Setting ${index + 1}` }),
    ])),
    footer: () => h(ActionButton, null, { default: () => 'Done' }),
  })),
}).mount('#app')

window.open = async () => {
  show.value = true
  await nextTick()
}

// The phone sheets outside ModalCard whose footer has a divider, for
// sheet-footer-divider.test.mjs: `window.drawer()` opens a bottom
// ResponsiveDrawer with a footer, `window.confirm()` a confirm sheet. Under
// naive's dark theme, as AppScaffold renders an application: the light
// theme's own footer line would pass the check without the kit's rule.
import { createApp, h, nextTick, ref } from 'vue'
import { NConfigProvider, NDialogProvider, darkTheme } from 'naive-ui'
import { ResponsiveDrawer, useConfirmAction } from '../../dist/index.js'

const drawer = ref(false)
let confirm

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme }, () => h(NDialogProvider, null, {
    default: () => [
      h({
        setup() {
          confirm = useConfirmAction()
          return () => null
        },
      }),
      h(ResponsiveDrawer, { modelValue: drawer.value, 'onUpdate:modelValue': (value) => { drawer.value = value }, title: 'Filters', placement: 'bottom' }, {
        default: () => h('p', 'Body'),
        footer: () => h('button', 'Apply'),
      }),
    ],
  })),
}).mount('#app')

window.drawer = async () => {
  drawer.value = true
  await nextTick()
}
window.confirm = () => {
  confirm({ title: 'Delete watch event?', content: 'Remove Oct 2?', confirmLabel: 'Delete', tone: 'danger' })
}

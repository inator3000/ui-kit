import { defineComponent, h, type Component } from 'vue'

import { warnDeprecated } from '../deprecation'
import AppLayoutComponent from './AppLayout.vue'

/**
 * The shell below `AppScaffold`: sider menu on desktop, header and drawer on
 * mobile.
 *
 * @deprecated since 0.10.0, removed in 0.11.0: no application uses it
 * directly. Use `AppScaffold`, which renders it.
 */
export const AppLayout = defineComponent({
  name: 'AppLayout',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    warnDeprecated('AppLayout', 'use AppScaffold, which renders the same shell')
    return () => h(AppLayoutComponent as Component, attrs, slots)
  },
}) as unknown as typeof AppLayoutComponent

export { activeMenuKey } from './activeMenuKey'

import { defineComponent, provide, type Component, type InjectionKey, type PropType, type VNode } from 'vue'

/**
 * Inside a `PageHeader`'s `#actions`: a `Button` shown as its icon alone
 * (an `ActionMenu`'s ⋮ among them) is `quiet` there unless it names its
 * own `variant`.
 */
export const PAGE_HEADER_ACTIONS: InjectionKey<true> = Symbol('ik-page-header-actions')

/**
 * The actions in the order declared, the menus among them (`menu`, the
 * kit's `ActionMenu`) moved after the rest: the ⋮ stands in the header's
 * corner, after the primary action, wherever it was declared. Only what
 * the slot gives at its top level: a menu inside a `<template v-if>` of
 * several actions, a `v-for`, or a component of the application's own
 * keeps its place.
 */
export function menusLast(nodes: VNode[], menu: Component): VNode[] {
  const menus = nodes.filter(node => node.type === menu)
  if (!menus.length) return nodes
  return [...nodes.filter(node => node.type !== menu), ...menus]
}

/**
 * The `#actions` slot rendered with the menus last, and the context that
 * makes its icon buttons quiet.
 */
export const PageHeaderActions = defineComponent({
  name: 'IkPageHeaderActions',
  props: {
    actions: { type: Function as PropType<() => unknown>, required: true },
    menu: { type: Object as PropType<Component>, required: true },
  },
  setup(props) {
    provide(PAGE_HEADER_ACTIONS, true)
    return () => menusLast(props.actions() as VNode[], props.menu)
  },
})

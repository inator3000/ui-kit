import type { InjectionKey, Ref } from 'vue'

/**
 * What a `PageShell` offers the components inside it. A `PageAction` registers
 * while it stands, so the shell leaves room under the last row for the
 * floating button on a phone; the returned function takes it back.
 */
export interface PageShellContext {
  registerFloatingAction(): () => void
  /**
   * A `SelectionBar` registers while it stands. Meanwhile a phone's floating
   * `PageAction` steps aside: the bar covers its place at the bottom, and
   * the bar's actions are what can be done while rows are picked.
   */
  registerSelectionBar?(): () => void
  /** A `SelectionBar` stands in the shell. */
  selecting?: Readonly<Ref<boolean>>
}

export const PAGE_SHELL: InjectionKey<PageShellContext> = Symbol('ik-page-shell')

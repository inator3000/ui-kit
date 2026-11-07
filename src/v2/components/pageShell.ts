import type { InjectionKey } from 'vue'

/**
 * What a `PageShell` offers the components inside it. A `PageAction` registers
 * while it stands, so the shell leaves room under the last row for the
 * floating button on a phone; the returned function takes it back.
 */
export interface PageShellContext {
  registerFloatingAction(): () => void
}

export const PAGE_SHELL: InjectionKey<PageShellContext> = Symbol('ik-page-shell')

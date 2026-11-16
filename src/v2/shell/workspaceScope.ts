import { computed, defineComponent, Fragment, h, inject, provide, type ComputedRef, type InjectionKey } from 'vue'

// The workspace the pages show. An application's pages and dialogs load
// what belongs to the workspace in use; when the user moves to another one
// (the account menu, a new workspace, an accepted invite, a deleted one)
// they have to load it again. The page is not reloaded for it: the
// AppScaffold's `activeWorkspace` is the scope, and what is drawn in a
// `WorkspaceScoped` (the `PageRouterView`'s page, a `SettingsDialog`'s
// screen) is drawn anew in the new workspace, while the shell, an open
// dialog and its animation stay where they are.

const workspaceScopeKey: InjectionKey<ComputedRef<string>> = Symbol('ik-workspace-scope')

/** Makes `id` the workspace scope of what is drawn under the caller. */
export function provideWorkspaceScope(id: () => string | number | null | undefined): ComputedRef<string> {
  const scope = computed(() => (id() ?? '') === '' ? '' : String(id()))
  provide(workspaceScopeKey, scope)
  return scope
}

/**
 * The id of the workspace in use, `''` outside an AppScaffold or without a
 * workspace. Call it in a component's setup under the scaffold: it is the
 * scaffold's `provide`, not the app's, so a Pinia store (`runWithContext`)
 * reads `''`; a component watching it hands the store the new workspace.
 */
export function useWorkspaceScope(): ComputedRef<string> {
  return inject(workspaceScopeKey, null) ?? computed(() => '')
}

/**
 * Its default slot, drawn anew whenever the workspace in use changes. With
 * `hold` (a dialog going out) it stays as it was until `hold` ends.
 */
export const WorkspaceScoped = defineComponent({
  name: 'WorkspaceScoped',
  props: { hold: { type: Boolean, default: false } },
  setup(props, { slots }) {
    const scope = useWorkspaceScope()
    let key = scope.value
    return () => {
      if (!props.hold) key = scope.value
      return h(Fragment, { key }, slots.default?.())
    }
  },
})

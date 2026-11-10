import type { InjectionKey, Ref } from 'vue'

/**
 * True from the moment AppScaffold starts a sign-out until someone signs in
 * again: the scaffold itself reports whether the server confirmed it, with
 * a retry. A page under it does not repeat that report from the auth
 * store's `sessionError`, which holds the same message.
 */
export const signOutReportKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol('inator-sign-out-report')

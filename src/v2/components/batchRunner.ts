import type { SelectOption } from './select'

/**
 * One action a v2 `BatchRunner` offers: a `SelectOption` (its `group` a
 * heading), or the root's naive-ui shape, a group `{ type: 'group', label,
 * children }` of `{ label, value }`s, which it flattens so an application's
 * list moves over as it is.
 */
export type BatchRunnerAction =
  | SelectOption<string>
  | { type: 'group'; label: string; key?: string | number; children: readonly { label: string; value: string; disabled?: boolean }[] }

export interface BatchRunnerProgress {
  current: number
  total: number
  succeeded: number
  failed: number
}

/** One account's outcome of a batch run, as the applications' servers send it. */
export interface BatchRunnerResult {
  account_id?: number | string
  login?: string
  type?: string
  error?: string
  [key: string]: unknown
}

/** The actions as `ComboBox` options: groups flattened into `group` headings. */
export function batchRunnerOptions(actions: readonly BatchRunnerAction[]): SelectOption<string>[] {
  return actions.flatMap((action) => {
    if ('type' in action && action.type === 'group') {
      return action.children.map(child => ({ value: child.value, label: child.label, disabled: child.disabled, group: action.label }))
    }
    return [action as SelectOption<string>]
  })
}

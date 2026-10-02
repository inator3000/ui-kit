import type { SelectGroupOption, SelectOption } from 'naive-ui'

export type BatchRunnerActionOption = SelectOption | SelectGroupOption

/** A built-in selection helper of a persistent `BatchActionBar`. */
export type BatchActionBarHelper = 'select-all' | 'copy' | 'clear'

export interface BatchRunnerProgress {
  current: number
  total: number
  succeeded: number
  failed: number
}

export interface BatchRunnerResultPresentation {
  label: string
  type?: string
  error?: string
}

export interface AccountBatchResult {
  account_id?: number | string
  login?: string
  type?: string
  error?: string
  [key: string]: any
}

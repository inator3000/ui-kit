import type { SelectGroupOption, SelectOption } from 'naive-ui'

export type BatchRunnerActionOption = SelectOption | SelectGroupOption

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

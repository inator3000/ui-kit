// 2.61.0: v2's BatchRunner takes the root's props, its actions in either the
// v2 shape or naive's groups, so an application's bindings move unchanged.
import { h } from 'vue'
import { BatchRunner, type BatchRunnerAction, type BatchRunnerResult } from '../../src/v2'

interface Account { id: number; login: string }
const actions: BatchRunnerAction[] = [
  { value: 'check', label: 'Check validity', group: 'Checks' },
  { type: 'group', label: 'Danger', key: 'danger', children: [{ label: 'Delete', value: 'delete' }] },
]
const results: BatchRunnerResult[] = [{ account_id: 1, login: 'ann', type: 'success' }]
const node = h(BatchRunner<Account>, {
  selected: [1],
  selectionTotal: 10,
  action: 'check',
  concurrency: 4,
  items: [{ id: 1, login: 'ann' }],
  actions,
  results,
  lastResult: results[0],
  progress: { current: 1, total: 1, succeeded: 1, failed: 0 },
  running: false,
  showSelectByLogin: true,
  resolveByLogin: async (logins: string[]) => logins.map((_, index) => index),
  keyField: 'id',
  loginField: 'login',
  'onUpdate:selected': (ids: (number | string)[]) => void ids,
  onRun: () => {},
})
// @ts-expect-error a key the items do not have
const wrongKey = h(BatchRunner<Account>, { selected: [], action: null, items: [], actions: [], keyField: 'email' })
void [node, wrongKey]

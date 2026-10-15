import type { Router } from 'vue-router'

import {
  collectCursorItems,
  createAbortableRequestGate,
  createLatestRequestGate,
  downloadBlob,
  formatCount,
  installInatorRouterLifecycle,
  parseDecimalInput,
  readStoredChoice,
  safeNextPath,
  writeStoredChoice,
  type CursorCollectionPage,
} from '../../src/runtime'

const path: string = safeNextPath('/dashboard', {
  origin: 'https://inator.test',
})
void path

const latest = createLatestRequestGate().start()
const current: boolean = latest.isCurrent()
void current

const abortable = createAbortableRequestGate().start()
const signal: AbortSignal = abortable.signal
void signal

declare const page: CursorCollectionPage<{ id: string }>
const items: Promise<{ id: string }[]> = collectCursorItems(async () => page)
void items

declare const router: Router
installInatorRouterLifecycle({
  router,
  bootstrap: async () => {},
  isAuthenticated: () => true,
  appTitle: 'Inator',
})

downloadBlob(new Blob(['x']), 'x.txt')
downloadBlob(new Blob(['x']), 'x.txt', { revokeAfterMs: 5_000 })
// @ts-expect-error the filename is required
downloadBlob(new Blob(['x']))

const counted: string = formatCount(2, { unit: ['event', 'events'] })
void counted
formatCount(2, { unit: { one: 'file', few: 'files', other: 'files' } })
// @ts-expect-error a unit record needs the `other` form
formatCount(2, { unit: { one: 'file' } })
// @ts-expect-error a unit tuple is [one, other]
formatCount(2, { unit: ['event'] })

// Only a valid reading carries a value; an invalid one has nothing to save.
const typed = parseDecimalInput('80,5')
const typedValue: number | null = typed.valid ? typed.value : null
void typedValue
// @ts-expect-error an invalid reading has no value
void parseDecimalInput('80,5,1').value

// A stored choice comes back as one of the choices, typed as they are.
const period: 'today' | '7d' | '30d' = readStoredChoice('app.period', ['today', '7d', '30d'], '30d')
const days: 1 | 30 | 365 = readStoredChoice('todo.range', [1, 30, 365], 30)
void [period, days]
writeStoredChoice('todo.range', 365)
// @ts-expect-error the default is one of the choices
readStoredChoice('app.period', ['today', '7d'] as const, '90d')
// @ts-expect-error only strings and numbers are stored
writeStoredChoice('app.flag', true)

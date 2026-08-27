import type { Router } from 'vue-router'

import {
  collectCursorItems,
  createAbortableRequestGate,
  createLatestRequestGate,
  installInatorRouterLifecycle,
  safeNextPath,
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

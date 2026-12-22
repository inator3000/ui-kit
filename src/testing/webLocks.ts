// For an application's component tests, as a setup file of the test runner:
// `setupFiles: ['@inator3000/ui-kit/testing/web-locks']` in Vitest.
//
// happy-dom and jsdom have no Web Locks, as a browser on plain http has none;
// there the API client's sign-in and refresh first wait about 0.1 s for other
// tabs. A browser over https has them, and so has a page that loads this file:
// one holder of a name at a time, the others in the order they asked. That is
// what the client uses; modes and options (`shared`, `ifAvailable`, `steal`,
// `signal`) are not simulated. Real Web Locks are left alone.
type Granted = (lock: { name: string, mode: 'exclusive' }) => unknown

const tails = new Map<string, Promise<unknown>>()

function request(name: string, options: unknown, callback?: Granted): Promise<unknown> {
  const granted = (callback ?? options) as Granted
  const run = async () => granted({ name, mode: 'exclusive' })
  const before = tails.get(name)
  const result = before ? before.then(run) : run()
  // A holder that failed hands the lock on all the same.
  const tail = result.then(() => undefined, () => undefined)
  tails.set(name, tail)
  void tail.then(() => { if (tails.get(name) === tail) tails.delete(name) })
  return result
}

const page = globalThis.navigator as (Navigator & { locks?: LockManager | null }) | undefined
if (page && !page.locks?.request) {
  Object.defineProperty(page, 'locks', { configurable: true, value: { request } })
}

export {}

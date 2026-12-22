// Tabs taking turns where the browser has no Web Locks: a page on plain http
// (an installation on a LAN) is no secure context, and `navigator.locks` is
// not there. Two tabs that sent the same refresh cookie at once were both
// signed out: the server ends the session of a refresh token used twice.
//
// `localStorage` has no compare-and-set, and a write reaches the other tabs a
// moment later, so one shared "locked by" entry could be won twice. Each tab
// writes a claim under a key of its own instead (Lamport's bakery): a ticket
// one higher than any it sees, then `SETTLE_MS` for the claims to reach each
// other, then the lowest ticket goes first and says so (`held`). A tab that
// claimed too late to be seen finds that `held` claim when its own time is up.
//
// - A tab that dies in its turn: `pagehide` takes the claim away; after a
//   crash it is given up `LEASE_MS` after its last sign of life.
// - A background tab's timers run once a second or, later, once a minute, so
//   nothing rests on them: the tabs that wait rewrite their claims, and the
//   `storage` event of that is not throttled. It wakes the one whose turn it
//   is, and has the one that holds the turn renew its claim.
// - What a tab did in its turn may reach the next one (over a
//   BroadcastChannel) later than the turn does. So with others waiting it
//   leaves a note in its claim's place, and the next tab reads it first.
// - No usable storage: the work runs at once, as it did without turns.
//
// Nothing secret is written. A claim goes with its turn; a note that nobody
// is left to read goes `LEASE_MS` later, or, its page closed, with the next turn.

const SETTLE_MS = 100
const POLL_MS = 100
const LEASE_MS = 10_000
const RENEW_MS = 2_000
/** How long a claim whose time is up is watched for a sign of life first: a computer that slept wakes with old ones. */
const WATCH_MS = 1_000

/** With a `note` the turn is over: the claim only carries it to the next tab. */
type Claim = { ticket: number, held: boolean, at: number, note?: string }
type Seen = { raw: string, since: number }

/** Monotonic: a clock set anew in the meantime changes no wait. */
const ticks = () => globalThis.performance?.now() ?? Date.now()

function parseClaim(raw: string | null): Claim | null {
  try {
    const claim: unknown = JSON.parse(raw ?? '')
    if (typeof claim !== 'object' || claim === null) return null
    const { ticket, held, at, note } = claim as Partial<Claim>
    if (typeof ticket !== 'number' || typeof held !== 'boolean' || typeof at !== 'number') return null
    return typeof note === 'string' ? { ticket, held, at, note } : { ticket, held, at }
  } catch {
    return null
  }
}

function pageStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Whether tabs can take turns through the page's storage: a page whose storage can be read. */
export function tabTurnsAvailable(): boolean {
  return typeof globalThis.window?.addEventListener === 'function' && pageStorage() !== null
}

// The clients of one page queue here, so a page has one claim at a time and
// each finds the others' claims to be other tabs'.
const pageTails = new Map<string, Promise<void>>()

export interface TabHandover {
  /** What the next tab must know before its turn, asked as this one's ends. */
  leave: () => string | null
  /** What the tab before left, told before the work runs. */
  take: (note: string) => void
}

/** Runs `work` once no other tab of this origin runs work under `name`. */
export function takeTabTurn<T>(name: string, handover: TabHandover, work: () => Promise<T>): Promise<T> {
  const run = async () => {
    const release = await claimTurn(name, handover)
    try {
      return await work()
    } finally {
      release()
    }
  }
  const result = (pageTails.get(name) ?? Promise.resolve()).then(run)
  pageTails.set(name, result.then(() => undefined, () => undefined))
  return result
}

async function claimTurn(name: string, handover: TabHandover): Promise<() => void> {
  const storage = pageStorage()
  if (!storage) return () => {}
  const prefix = `${name}:turn:`
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  const key = prefix + id
  const seen = new Map<string, Seen>()
  const notes = new Map<string, { at: number, note: string }>()
  let ticket = 0
  let held = false
  let settledFrom = 0
  let written = 0
  let writtenAt = 0
  let wake: (() => void) | null = null

  const write = () => {
    written = ticks()
    writtenAt = Date.now()
    storage.setItem(key, JSON.stringify({ ticket, held, at: writtenAt } satisfies Claim))
  }

  /** The other tabs' live claims; those of tabs that are gone are removed. */
  const others = () => {
    const now = ticks()
    const found: (Claim & { id: string })[] = []
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    for (const other of keys) {
      if (!other?.startsWith(prefix) || other === key) continue
      const raw = storage.getItem(other)
      if (raw === null) continue
      let last = seen.get(other)
      if (last?.raw !== raw) {
        last = { raw, since: now }
        seen.set(other, last)
      }
      const claim = parseClaim(raw)
      if (claim?.note !== undefined) {
        if (Math.abs(Date.now() - claim.at) > LEASE_MS) storage.removeItem(other)
        else notes.set(other, { at: claim.at, note: claim.note })
        continue
      }
      const still = now - last.since
      const age = claim ? Date.now() - claim.at : Infinity
      // By the clock it is long over (or from the future: the clock was set
      // back), or it did not move for a whole lease under our eyes.
      const over = (age > LEASE_MS || age < -LEASE_MS) && still >= WATCH_MS
      if (!claim || over || still >= LEASE_MS) {
        storage.removeItem(other)
        seen.delete(other)
        continue
      }
      found.push({ ...claim, id: other.slice(prefix.length) })
    }
    return found
  }

  const claim = () => {
    ticket = 1 + Math.max(0, ...others().map(other => other.ticket))
    settledFrom = ticks()
    write()
  }

  /** Whether the turn is ours now. */
  const advance = (): boolean => {
    if (ticks() - settledFrom < SETTLE_MS) return false
    const waiting = others()
    // This tab was frozen, or the computer slept: the others may have taken
    // it for gone and passed it, so it queues anew behind them.
    const lost = storage.getItem(key) === null
      || ticks() - written > LEASE_MS
      || Math.abs(Date.now() - writtenAt) > LEASE_MS
    if (lost && waiting.length) {
      claim()
      return false
    }
    const before = waiting.some(other => (
      other.held || other.ticket < ticket || (other.ticket === ticket && other.id < id)
    ))
    if (!before) {
      held = true
      write()
      const [latest] = [...notes.values()].sort((a, b) => b.at - a.at)
      for (const read of notes.keys()) storage.removeItem(read)
      if (latest) handover.take(latest.note)
      return true
    }
    // Shows the others this tab still waits, and wakes the one before it. Not
    // at every wake, or two that wait would wake each other without end.
    if (ticks() - written >= POLL_MS) write()
    return false
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && !event.key.startsWith(prefix)) return
    if (!held) wake?.()
    else if (ticks() - written > RENEW_MS) renew()
  }
  const renew = () => {
    try {
      write()
    } catch {
      // Storage went away during the turn: the work goes on.
    }
  }
  const timer = setInterval(() => { if (held) renew() }, RENEW_MS)
  // The page goes: the claim with it. A page the browser keeps and shows
  // again claims anew.
  const withdraw = () => {
    try {
      storage.removeItem(key)
    } catch {
      // Nothing to take away.
    }
  }
  /** In one write: whoever sees the turn end sees the note. */
  const leaveNote = (): boolean => {
    try {
      const note = held ? handover.leave() : null
      if (note === null || !others().length) return false
      storage.setItem(key, JSON.stringify({ ticket, held: false, at: Date.now(), note } satisfies Claim))
      setTimeout(withdraw, LEASE_MS)
      return true
    } catch {
      return false
    }
  }
  const release = () => {
    clearInterval(timer)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pagehide', withdraw)
    if (!leaveNote()) withdraw()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('pagehide', withdraw)

  try {
    claim()
    while (!advance()) {
      await new Promise<void>((resolve) => {
        const wait = setTimeout(resolve, Math.max(POLL_MS, SETTLE_MS - (ticks() - settledFrom)))
        wake = () => {
          clearTimeout(wait)
          resolve()
        }
      })
      wake = null
    }
  } catch {
    // Storage that cannot be written (blocked, full): no turns, as before.
    release()
  }
  return release
}

// The v2 useDiscardGuard and useConfirmAction take what the root's took: an
// application moving onto the v2 shell switches the import and nothing else
// (thinginator's class editors pass a getter, a prompt object and
// `route: true`; cookinator and dashinator ask with a title, content, words
// and a tone).
import {
  useConfirmAction as rootConfirmAction,
  type ConfirmActionOptions as RootConfirmActionOptions,
  type DiscardGuard as RootDiscardGuard,
  type DiscardGuardOptions as RootDiscardGuardOptions,
} from '../../src'
import {
  DEFAULT_DISCARD_PROMPT,
  useConfirmAction,
  useDiscardGuard,
  type ConfirmAction,
  type ConfirmActionOptions,
  type DiscardGuard,
  type DiscardGuardOptions,
  type DiscardPrompt,
} from '../../src/v2'

declare const dirty: () => boolean
const LEAVE_PROMPT = {
  title: 'Leave without saving?',
  content: 'The changes to this class are not saved yet.',
  confirmLabel: 'Leave',
  cancelLabel: 'Keep editing',
}

const guard: DiscardGuard = useDiscardGuard({ dirty, prompt: LEAVE_PROMPT, route: true })
const discarded: Promise<boolean> = guard.confirmDiscard()
const guarding: boolean = guard.guarding()

declare const rootOptions: RootDiscardGuardOptions
const v2Options: DiscardGuardOptions = rootOptions
declare const v2Guard: DiscardGuard
const asRoot: RootDiscardGuard = v2Guard

const prompt: DiscardPrompt = DEFAULT_DISCARD_PROMPT

declare const rootAsk: RootConfirmActionOptions
const ask: ConfirmAction = useConfirmAction()
const confirmed: Promise<boolean> = ask(rootAsk)
const v2Ask: ConfirmActionOptions = { title: 'Delete this thing?', content: 'There is no undo.', confirmLabel: 'Delete', tone: 'danger', mobileSheet: false }
const sameShape: ReturnType<typeof rootConfirmAction> = useConfirmAction()

// @ts-expect-error a tone the dialog does not have
ask({ title: 'Delete?', content: '', tone: 'error' })
// @ts-expect-error `dirty` is required
useDiscardGuard({ route: true })

void [discarded, guarding, v2Options, asRoot, prompt, confirmed, v2Ask, sameShape]

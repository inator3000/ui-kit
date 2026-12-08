// The v2 useDiscardGuard and useConfirmAction: an application on the v2
// shell passes them what it always passed
// (thinginator's class editors pass a getter, a prompt object and
// `route: true`; cookinator and dashinator ask with a title, content, words
// and a tone).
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

const v2Options: DiscardGuardOptions = { dirty, prompt: LEAVE_PROMPT }

const prompt: DiscardPrompt = DEFAULT_DISCARD_PROMPT

const ask: ConfirmAction = useConfirmAction()
const confirmed: Promise<boolean> = ask({ title: 'Delete this thing?', content: 'There is no undo.' })
const v2Ask: ConfirmActionOptions = { title: 'Delete this thing?', content: 'There is no undo.', confirmLabel: 'Delete', tone: 'danger', mobileSheet: false }

// @ts-expect-error a tone the dialog does not have
ask({ title: 'Delete?', content: '', tone: 'error' })
// @ts-expect-error `dirty` is required
useDiscardGuard({ route: true })

void [discarded, guarding, v2Options, prompt, confirmed, v2Ask]

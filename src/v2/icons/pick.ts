/**
 * An icon a user picks for a thing of their own (a dashboard card, a
 * category): a name from `icons` or a single emoji, stored as one string.
 * `IconPicker` edits it and `IconGlyph` draws it; these are the rules both
 * follow, for an application that checks a value before it sends it.
 *
 * A stored name the registry no longer has resolves to nothing, so the
 * thing draws its usual icon: the registry is the kit's and a server that
 * stored the value cannot know it.
 */
import { icons, type IconName } from './icons'

/** The longest stored value, in UTF-16 units: the longest name is 12, a ZWJ family or a tag flag 11–14. */
export const ICON_VALUE_MAX = 32

/** What a stored value draws. */
export type ResolvedIcon = { kind: 'icon'; name: IconName } | { kind: 'emoji'; text: string }

const PICTOGRAPHIC = /\p{Extended_Pictographic}/u
// Drawn as an emoji and not as text: a character emoji by default, or one
// asked to be (U+FE0F). `©`, `™` and `↔` are pictographs a font draws as
// text, and a joiner after one does not change that.
const PRESENTED = /\p{Emoji_Presentation}|\uFE0F/u
const INDICATORS = /^\p{Regional_Indicator}+$/u
const KEYCAP = /^[0-9#*]\uFE0F?\u20E3$/u
let segmenter: Intl.Segmenter | undefined

function graphemes(text: string): number {
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  let count = 0
  for (const _ of segmenter.segment(text)) count += 1
  return count
}

/**
 * One grapheme that draws as an emoji (🔧, 🇺🇦, 👨‍👩‍👧, 1️⃣, ©️), not a letter, a
 * word, two emoji, a pictograph drawn as text (`©`, `™`) or half a flag.
 * It checks one grapheme cluster, not the RGI list: a cluster no font has
 * as one emoji (`🔧‍🔧`) passes and draws as two.
 */
export function isEmoji(text: string): boolean {
  const value = text.trim()
  if (!value || value.length > ICON_VALUE_MAX) return false
  // A flag is two regional indicators; one alone draws as a boxed letter.
  if (INDICATORS.test(value)) return [...value].length === 2
  if (KEYCAP.test(value)) return true
  return PICTOGRAPHIC.test(value) && PRESENTED.test(value) && graphemes(value) === 1
}

/** A name `icons` has (its own keys only: not `toString`). */
export function isIconName(value: string): value is IconName {
  return Object.hasOwn(icons, value)
}

/** What a stored value draws, or null: empty, or neither a name the registry has nor one emoji. */
export function resolveIcon(value: string | null | undefined): ResolvedIcon | null {
  const text = value?.trim()
  if (!text) return null
  if (isIconName(text)) return { kind: 'icon', name: text }
  if (isEmoji(text)) return { kind: 'emoji', text }
  return null
}

/** A name as words: `rowsView` → "Rows view". */
export function iconLabel(name: IconName): string {
  const spaced = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/**
 * The names that are controls, not subjects: a thing is not about "close"
 * or "drag", so a picker leaves them out unless an application names them.
 */
export const iconControls: ReadonlySet<IconName> = new Set<IconName>([
  'add',
  'newWorkspace',
  'logout',
  'more',
  'close',
  'drag',
  'up',
  'down',
  'sort',
  'next',
  'forward',
  'back',
  'expand',
  'show',
  'hide',
  'menu',
  'rowsView',
  'cardsView',
  'tableView',
  'treeView',
  'edit',
  'editMode',
  'delete',
  'duplicate',
  'replace',
  'options',
  'done',
  'undo',
  'redo',
  'snap',
  'grid',
  'zoomIn',
  'zoomOut',
  'unlock',
  'start',
  'stop',
  'skip',
  'refresh',
  'onOff',
  'link',
  'sound',
  'muted',
  'todo',
  'minus',
  'collapse',
  'maximize',
  'minimize',
  'external',
  'share',
  'copy',
  'merge',
  'pause',
  'repeat',
  'locate',
  'doneAll',
  'previous',
  'addPerson',
  'removePerson',
  'import',
  'live',
])

/**
 * The names a picker offers, once per drawing (`home` and `dashboard` are
 * one house: the first of them stays): `suggested` first in its order,
 * then `names` (every subject in the registry without it) by name.
 */
export function pickerIcons(options: { names?: readonly IconName[]; suggested?: readonly IconName[] } = {}): IconName[] {
  const all = options.names
    ?? (Object.keys(icons) as IconName[]).filter(name => !iconControls.has(name))
  const rest = [...all].filter(isIconName).sort()
  const seen = new Set<unknown>()
  const out: IconName[] = []
  for (const name of [...(options.suggested ?? []), ...rest]) {
    if (!isIconName(name) || seen.has(icons[name])) continue
    seen.add(icons[name])
    out.push(name)
  }
  return out
}

/** The words a name is found by: its own, split ("rowsView" → "rows view"), and its drawing's ("wrench"). */
function words(name: IconName): string {
  const drawing = (icons[name] as { displayName?: string }).displayName ?? ''
  return `${name} ${name.replace(/([a-z])([A-Z])/g, '$1 $2')} ${drawing.replace(/-/g, ' ')}`.toLowerCase()
}

/** The names of `list` a query finds, in their order: `wrench` finds Maintenance, `shelving` Storage. */
export function searchIcons(query: string, list: readonly IconName[]): IconName[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...list]
  return list.filter(name => words(name).includes(needle))
}

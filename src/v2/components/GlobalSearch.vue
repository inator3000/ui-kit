<template>
  <dialog
    ref="dialog"
    class="ik-gsearch"
    :class="[`ik-gsearch--${layout}`, { 'ik-gsearch--open': open, 'ik-gsearch--phone': phone }]"
    :aria-label="label"
    @cancel="control.onCancel"
    @close="control.onClose"
    @pointerdown="control.onPointerdown"
    @click="control.onClick"
  >
    <div ref="panel" class="ik-gsearch__panel">
      <div class="ik-gsearch__bar">
        <button v-if="phone && layout === 'inline'" type="button" class="ik-gsearch__back" :aria-label="closeLabel" @click="close">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <svg v-else class="ik-gsearch__glass" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M10.5 10.5L14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>
        <span ref="field" class="ik-gsearch__field" :style="lineStyle">
        <input
          ref="input"
          v-model="text"
          class="ik-gsearch__input"
          :class="{ 'ik-gsearch__input--painted': !!painter }"
          :type="painter ? 'text' : 'search'"
          role="combobox"
          aria-autocomplete="list"
          :aria-expanded="hasRows"
          :aria-controls="listId"
          :aria-activedescendant="shownActiveId"
          :aria-label="label"
          :placeholder="placeholder"
          maxlength="200"
          enterkeyhint="go"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          @keydown="onKeydown"
          @input="onInput"
          @keyup="syncCaret"
          @click="syncCaret"
          @select="syncCaret"
          @scroll="syncCaret"
        >
        <!-- A source's colours for the query, behind the input's own transparent text: the caret,
             the selection and an IME's composing stay the input's; this copy scrolls with it. -->
        <span v-if="painter" class="ik-gsearch__paint" aria-hidden="true" data-testid="gsearch-paint"
          ><span class="ik-gsearch__paint-line" :style="{ transform: `translateX(${-scrollX}px)` }"
            ><span v-for="(piece, at) in paint" :key="at" :class="piece.className || undefined">{{ piece.text }}</span></span
          ></span>
        </span>
        <span v-if="busy" class="ik-gsearch__spinner" aria-hidden="true" />
        <button v-if="phone && layout !== 'inline'" type="button" class="ik-gsearch__cancel" @click="close">{{ cancelLabel }}</button>
        <kbd v-else-if="!phone" class="ik-gsearch__esc">Esc</kbd>
      </div>
      <div v-if="scopes.length > 1" class="ik-gsearch__scopes" role="radiogroup" :aria-label="scopeLabel" @keydown="onScopeKeydown">
        <button
          v-for="one in scopeChoices"
          :key="one.key ?? ''"
          type="button"
          role="radio"
          class="ik-gsearch__scope"
          :aria-checked="scope === one.key"
          :tabindex="scope === one.key ? 0 : -1"
          @click="setScope(one.key)"
        >{{ one.label }}</button>
      </div>
      <!-- The scope Tab took, for a screen reader: the focus stays in the field. -->
      <span class="ik-gsearch__announce" role="status">{{ scopeNews }}</span>
      <div v-if="hintChips.length" ref="hintRow" class="ik-gsearch__hints" role="group" :aria-label="hintsLabel" @keydown="onHintKeydown">
        <button
          v-for="(chip, at) in hintChips"
          :key="at"
          type="button"
          class="ik-gsearch__hint"
          :title="chip.detail ?? undefined"
          @pointerdown.prevent
          @click="take(chip)"
        >{{ chip.label }}</button>
      </div>
      <div class="ik-gsearch__body">
        <div
          :id="listId"
          ref="results"
          class="ik-gsearch__results"
          :role="hasRows ? 'listbox' : undefined"
          :aria-label="hasRows ? resultsLabel : undefined"
          :aria-busy="busy"
          :style="held ? { minHeight: `${held}px` } : undefined"
        >
          <p v-if="limited !== false" class="ik-gsearch__note ik-gsearch__note--warn" role="status">
            {{ limited === null ? 'Searching too fast. Try again in a moment.' : `Searching too fast. Try again in ${limited} s.` }}
          </p>
          <p v-if="offline" class="ik-gsearch__note ik-gsearch__note--warn" role="status">Couldn’t search right now. Showing what this page knows.</p>
          <div v-for="group in shown" :key="group.key" class="ik-gsearch__group" role="group" :aria-labelledby="`${listId}-${group.key}`">
            <div :id="`${listId}-${group.key}`" class="ik-gsearch__heading">
              <span>{{ group.label }}</span>
              <span v-if="group.total != null && group.total > group.hits.length" class="ik-gsearch__count">{{ group.total }}</span>
            </div>
            <div
              v-for="row in group.rows"
              :id="row.id"
              :key="row.id"
              class="ik-gsearch__row"
              :class="{ 'ik-gsearch__row--active': marked(row), 'ik-gsearch__row--more': row.kind === 'more', 'ik-gsearch__row--hint': row.kind === 'suggest', 'ik-gsearch__row--stale': group.stale }"
              role="option"
              :aria-selected="marked(row)"
              :aria-disabled="group.stale || undefined"
              @pointerdown="row.kind === 'suggest' && $event.preventDefault()"
              @pointermove="group.stale || choose(row.index)"
              @click="group.stale || pick(row, $event)"
            >
              <template v-if="row.kind === 'suggest'">
                <span class="ik-gsearch__icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8h9M9 5l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                <span class="ik-gsearch__text">
                  <span class="ik-gsearch__title">{{ row.suggestion.label }}</span>
                  <span v-if="row.suggestion.detail" class="ik-gsearch__subtitle">{{ row.suggestion.detail }}</span>
                </span>
                <kbd v-if="marked(row) && !phone" class="ik-gsearch__enter" aria-hidden="true">Tab</kbd>
              </template>
              <template v-else-if="row.kind === 'hit'">
                <span class="ik-gsearch__icon" aria-hidden="true"><component :is="iconOf(row.hit)" /></span>
                <span class="ik-gsearch__text">
                  <span class="ik-gsearch__title"><template v-for="(part, at) in highlightParts(row.hit.title, query.text)" :key="at"><mark v-if="part.match">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
                  <span v-if="row.hit.subtitle" class="ik-gsearch__subtitle">{{ row.hit.subtitle }}</span>
                </span>
                <span v-if="marked(row) && !phone" class="ik-gsearch__enter" aria-hidden="true">↵</span>
              </template>
              <template v-else>
                <span class="ik-gsearch__icon" aria-hidden="true" />
                <span class="ik-gsearch__text"><span class="ik-gsearch__title">See all {{ group.total ?? '' }} {{ group.label.toLowerCase() }} →</span></span>
              </template>
            </div>
            <p v-if="group.notice" class="ik-gsearch__note">{{ group.notice }}</p>
            <p v-if="group.error" class="ik-gsearch__note ik-gsearch__note--warn">{{ group.error === 'timeout' ? `${group.label} took too long.` : `Couldn’t search ${group.label.toLowerCase()}.` }}</p>
          </div>
          <!-- While loading with nothing to show it holds its place, unseen: the area never collapses. -->
          <p v-if="!shown.length" role="status" class="ik-gsearch__empty" :class="{ 'ik-gsearch__empty--held': busy }" :aria-hidden="busy || undefined">{{ query.text ? `Nothing found for “${query.text}”.` : emptyLabel }}</p>
        </div>
        <aside v-if="layout === 'preview' && !phone" class="ik-gsearch__preview" aria-live="polite">
          <slot name="preview" :hit="activeHit">
            <template v-if="activeHit">
              <div class="ik-gsearch__preview-icon" aria-hidden="true"><component :is="iconOf(activeHit)" /></div>
              <h3 class="ik-gsearch__preview-title">{{ activeHit.title }}</h3>
              <p v-if="activeHit.subtitle" class="ik-gsearch__preview-sub">{{ activeHit.subtitle }}</p>
              <dl v-if="activeHit.meta" class="ik-gsearch__meta">
                <template v-for="(value, key) in activeHit.meta" :key="key">
                  <template v-if="value !== null && value !== ''"><dt>{{ key }}</dt><dd>{{ value }}</dd></template>
                </template>
              </dl>
            </template>
            <p v-else class="ik-gsearch__preview-empty">Move through the results to see one here.</p>
          </slot>
        </aside>
      </div>
      <footer v-if="!phone" class="ik-gsearch__keys" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
        <span><kbd>↵</kbd> open</span>
        <span><kbd>{{ mac ? '⌘' : 'Ctrl' }}</kbd><kbd>↵</kbd> new tab</span>
        <span v-if="completions.length"><kbd>Tab</kbd> complete</span>
        <span v-else><kbd>Tab</kbd> scope</span>
        <span v-if="hintChips.length"><kbd>→</kbd> chips</span>
        <span class="ik-gsearch__keys-end"><kbd>Esc</kbd> close</span>
      </footer>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// The shell's search dialog (AppScaffold `search`), opened by "/", Ctrl K or
// ⌘ K, or the shell's search button. One field, focus never leaves it
// (combobox + listbox, `aria-activedescendant`): the arrows move through the
// rows of every group, PageDown/PageUp jump a group, Enter opens, Ctrl or ⌘
// Enter opens in a new tab, Escape clears the text, then closes. A leading
// `key:` naming a scope narrows to it, as the chips do. A pick opens its page
// with the focus on no control, as a page just loaded; Escape, Cancel and a
// click outside give it back to what had it as the search opened.
//
// Sources answer in their order; local ones (the menu's pages) at once, the
// others 250ms after the typing stops, the previous request aborted, each
// text's answer kept while the dialog is open. Only the latest text's answer
// is ever shown. With no text: the recent picks of this workspace, what the
// `empty` sources answer and, with `navSearchSource({ empty: 'all' })`, the
// pages (by default they wait for a text or their own scope). A lone exact title (score 1) across the groups leads as
// "Top hit".
//
// A source with `suggest` completes the field as typed (an application's
// query language): chips under the field, and "Suggestions" first in the
// results. The arrows reach them; Enter or a click on one, or Tab, takes it
// into the field and keeps the focus there. While nothing is chosen, Enter
// still opens the first result, so a suggestion never takes a typed word
// away. Without a `suggest` source the dialog is as it was.
//
// `layout`: 'palette' (a dialog under the top), 'preview' (wider, the active
// row's details beside the list; a bottom sheet on a phone, its field at the
// thumb), 'inline' (by the sidebar on a desktop, the top bar turned field on
// a phone). On a phone the panel fills the visual viewport, above the keyboard.
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { useDialog } from '../composables/useDialog'
import { useKeyboardInset } from '../composables/useKeyboardInset'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import {
  GlobalSearchRateLimited,
  highlightParts,
  isAppPath,
  parseScope,
  recentSearches,
  type GlobalSearchGroup,
  type GlobalSearchHints,
  type GlobalSearchHit,
  type GlobalSearchSource,
  type GlobalSearchSuggestion,
} from '../globalSearch'
import { navIcons } from '../icons/icons'

const props = withDefaults(defineProps<{
  sources: readonly GlobalSearchSource[]
  layout?: 'palette' | 'preview' | 'inline'
  /** Recents are kept per `namespace` (the application) and `workspace`. */
  namespace: string
  workspace?: string | number | null
  label?: string
  placeholder?: string
  resultsLabel?: string
  scopeLabel?: string
  cancelLabel?: string
  closeLabel?: string
  emptyLabel?: string
  suggestionsLabel?: string
  hintsLabel?: string
  debounceMs?: number
}>(), {
  layout: 'palette',
  workspace: null,
  label: 'Search',
  placeholder: 'Search…',
  resultsLabel: 'Results',
  scopeLabel: 'Search in',
  cancelLabel: 'Cancel',
  closeLabel: 'Close search',
  emptyLabel: 'Type to search.',
  suggestionsLabel: 'Suggestions',
  hintsLabel: 'Search by',
  debounceMs: 250,
})
const show = defineModel<boolean>('show', { default: false })
const emit = defineEmits<{ pick: [hit: GlobalSearchHit] }>()

const router = (() => { try { return useRouter() } catch { return undefined } })()
const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
const listId = `ik-gsearch-${useId()}`
const dialog = ref<HTMLDialogElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const results = ref<HTMLElement | null>(null)
// The results area's height when a search started loading: kept as its
// least height until the answer is in, so the dialog does not jump.
const held = ref(0)
const input = ref<HTMLInputElement | null>(null)
const text = ref('')
const scope = ref<string | null>(null)
const scopeNews = ref('')
const hintRow = ref<HTMLElement | null>(null)
const active = ref(0)
// What the user moved to (arrows, pointer) since the text last changed, by
// the row's `choice`: an answer coming in renumbers the rows and may demote
// a top hit into its group, the choice stays on what it opens. Until a move, while the text's answer loads, no row shows as chosen:
// Enter waits for the answer and opens its first row.
const chosen = ref<string | null>(null)
const busy = ref(false)
const limited = ref<number | null | false>(false)
const offline = ref(false)
// Each source's latest answer and the text (and scope) it answered. One for
// an earlier text stays on screen while the current one loads, but inert: no
// row of it can be moved to or picked, and it makes no top hit.
type Answer = { key: string; groups: readonly GlobalSearchGroup[] }
const answers = shallowRef<(Answer | undefined)[]>([])
const recents = recentSearches(props.namespace, () => props.workspace)
const recent = shallowRef<GlobalSearchHit[]>([])

// Closed by a pick: the page it opens starts with the focus on no control.
let picked = false
const control = useDialog({
  dialog,
  panel,
  show: () => show.value,
  dismiss: () => { show.value = false },
  shown: () => { picked = false; input.value?.focus({ preventScroll: true }); input.value?.select() },
  returnFocus: () => !picked,
})
const open = control.open
useKeyboardInset(panel, computed(() => show.value && phone.value))

const scopes = computed(() => props.sources.flatMap(source => source.scopes))
const scopeChoices = computed(() => [{ key: null as string | null, label: 'All' }, ...scopes.value])
const query = computed(() => {
  const typed = parseScope(text.value, scopes.value.map(one => one.key))
  return { scope: typed.scope ?? scope.value, text: typed.text }
})
const answerKey = (one: { scope: string | null; text: string }) => `${one.scope ?? ''}\u0000${one.text}`

// `choice` names what a row opens, whichever group shows it: a hit by its
// URL (the top hit and the same hit back in its group are one choice), a
// group's "See all" by the group.
type Row =
  | { kind: 'hit'; id: string; choice: string; index: number; hit: GlobalSearchHit }
  | { kind: 'more'; id: string; choice: string; index: number; url: string }
  | { kind: 'suggest'; id: string; choice: string; index: number; suggestion: GlobalSearchSuggestion }
type ShownGroup = GlobalSearchGroup & { rows: Row[]; stale: boolean }

// The `suggest` sources' hints for the field's text as it is now: an answer
// for an earlier text is never shown.
const caret = ref(0)
const hints = shallowRef<{ text: string; chips: GlobalSearchSuggestion[]; completions: GlobalSearchSuggestion[] }>({ text: '', chips: [], completions: [] })
const hintChips = computed(() => (hints.value.text === text.value ? hints.value.chips : []))
const completions = computed(() => (hints.value.text === text.value ? hints.value.completions : []))
const SUGGEST = 'ik-suggest'

const shown = computed<ShownGroup[]>(() => {
  const groups: (GlobalSearchGroup & { stale: boolean })[] = []
  if (!query.value.text && recent.value.length && !query.value.scope) {
    groups.push({ key: 'recent', label: 'Recent', hits: recent.value.slice(0, 5), stale: false })
  }
  const current = answerKey(query.value)
  for (const answer of answers.value) {
    for (const group of answer?.groups ?? []) groups.push({ ...group, stale: answer!.key !== current })
  }
  const exact = groups.flatMap(group => (group.stale ? [] : group.hits.filter(hit => hit.score === 1)))
  let top: GlobalSearchHit | null = null
  if (query.value.text && exact.length === 1) {
    top = exact[0]!
    groups.unshift({ key: 'top', label: 'Top hit', hits: [top], stale: false })
  }
  if (completions.value.length) groups.unshift({ key: SUGGEST, label: props.suggestionsLabel, hits: [], stale: false })
  let index = 0
  return groups
    .map(group => {
      if (group.key === SUGGEST) {
        const rows: Row[] = completions.value.map((suggestion, at) => ({ kind: 'suggest' as const, id: `${listId}-${SUGGEST}-${at}`, choice: `suggest:${suggestion.text}`, index: index++, suggestion }))
        return { ...group, rows }
      }
      const hits = group.key === 'top' || !top ? group.hits : group.hits.filter(hit => hit !== top)
      // A stale row has no index: the arrows, Enter and the pointer skip it.
      const rows: Row[] = hits.map(hit => ({ kind: 'hit' as const, id: `${listId}-${group.key}-${hit.id}`, choice: `hit:${hit.url}`, index: group.stale ? -1 : index++, hit }))
      if (!group.stale && group.moreUrl && group.total != null && group.total > group.hits.length) {
        rows.push({ kind: 'more', id: `${listId}-${group.key}-more`, choice: `more:${group.key}`, index: index++, url: group.moreUrl })
      }
      return { ...group, hits, rows }
    })
    // While the field is being completed (`class:`), a group with nothing
    // but a notice ("Read as plain text") is noise; an error still shows.
    .filter(group => group.rows.length || group.error || (group.notice && !completions.value.length))
})
const rows = computed(() => shown.value.flatMap(group => group.rows).filter(row => row.index >= 0))
// The row marked while nothing is chosen: the first result, a suggestion
// only when there is nothing else.
const firstPick = (list: readonly Row[]) => Math.max(0, list.findIndex(row => row.kind !== 'suggest'))
const activeRow = computed(() => rows.value[active.value])
// A list with nothing to choose is no listbox: only the words why.
const hasRows = computed(() => shown.value.some(group => group.rows.length > 0))
const activeId = computed(() => activeRow.value?.id)
const showsActive = computed(() => !busy.value || chosen.value !== null)
const shownActiveId = computed(() => (showsActive.value ? activeId.value : undefined))
const marked = (row: Row) => showsActive.value && row.index === active.value
function choose(index: number) {
  active.value = index
  chosen.value = rows.value[index]?.choice ?? null
  // A move after Enter means the user is still choosing: no deferred pick.
  enterPending = null
}
const activeHit = computed(() => (activeRow.value?.kind === 'hit' ? activeRow.value.hit : null))

function iconOf(hit: GlobalSearchHit): Component | null {
  const icon = hit.icon
  if (icon && typeof icon !== 'string') return icon
  return (icon && (navIcons as Record<string, Component>)[icon]) || navIcons.search || null
}

// Searching ---------------------------------------------------------------

const cache = new Map<string, Answer[]>()
let controller: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0
// Enter pressed while the current text's answer was still on its way: it
// opens the active row once that answer is in, never a row of the last one.
let enterPending: { ctrlKey: boolean; metaKey: boolean } | null = null

function run() {
  const { text: typed, scope: within } = query.value
  // Measured before this text's answer changes the rows (the DOM is still the last text's).
  const before = results.value?.offsetHeight ?? 0
  const key = answerKey(query.value)
  const mine = ++generation
  enterPending = null
  chosen.value = null
  clearTimeout(timer)
  controller?.abort()
  controller = new AbortController()
  const signal = controller.signal
  limited.value = false
  offline.value = false
  const hit = cache.get(key)
  if (hit) {
    answers.value = hit
    busy.value = false
    active.value = firstPick(rows.value)
    return
  }
  const next: (Answer | undefined)[] = props.sources.map(() => undefined)
  const settle = (at: number, groups: readonly GlobalSearchGroup[]) => {
    if (mine !== generation) return
    next[at] = { key, groups }
    answers.value = [...next]
  }
  // The local sources answer first; the remote ones keep the previous
  // answer on screen until theirs arrives (no flash of nothing).
  const remote = props.sources.map((source, at) => ({ source, at })).filter(({ source }) => !source.local)
  props.sources.forEach((source, at) => {
    if (!source.local) { next[at] = answers.value[at]; return }
    void source.search(typed, { signal, scope: within }).then(groups => settle(at, groups), () => settle(at, []))
  })
  if (!typed || !remote.length) {
    remote.forEach(({ at }) => { next[at] = { key, groups: [] } })
    answers.value = [...next]
    busy.value = false
    active.value = firstPick(rows.value)
    // The sources that answer the empty text too (saved searches), at once.
    if (!typed) {
      remote.filter(({ source }) => source.empty).forEach(({ source, at }) => {
        void source.search('', { signal, scope: within }).then(groups => settle(at, groups), () => settle(at, []))
      })
    }
    return
  }
  busy.value = true
  held.value = Math.max(held.value, before)
  timer = setTimeout(() => {
    void Promise.all(remote.map(({ source, at }) => source.search(typed, { signal, scope: within }).then(
      groups => { settle(at, groups) },
      error => {
        if (signal.aborted || mine !== generation) return
        if (error instanceof GlobalSearchRateLimited) limited.value = error.retryAfter
        else offline.value = true
        settle(at, [])
      },
    ))).then(() => {
      if (mine !== generation) return
      busy.value = false
      if (!limited.value && !offline.value) cache.set(key, [...next] as Answer[])
      const opener = enterPending
      enterPending = null
      if (opener && !limited.value && !offline.value) {
        void nextTick(() => {
          const row = activeRow.value
          if (row && show.value && mine === generation) pick(row, opener)
        })
      }
    })
  }, props.debounceMs)
  active.value = firstPick(rows.value)
}

watch(query, run, { deep: true })
watch(busy, loading => { if (!loading) held.value = 0 })
watch(rows, now => {
  const at = chosen.value === null ? -1 : now.findIndex(row => row.choice === chosen.value)
  if (at >= 0) active.value = at
  else {
    chosen.value = null
    active.value = firstPick(now)
  }
})

// Hints -------------------------------------------------------------------

let hintController: AbortController | null = null
let hintGeneration = 0

function suggest() {
  hintController?.abort()
  const suggesters = props.sources.filter(source => source.suggest)
  const typed = text.value
  if (!show.value || !suggesters.length) {
    hints.value = { text: typed, chips: [], completions: [] }
    return
  }
  const mine = ++hintGeneration
  hintController = new AbortController()
  const context = { caret: Math.min(caret.value, typed.length), scope: query.value.scope, signal: hintController.signal }
  void Promise.all(suggesters.map(source => Promise.resolve().then(() => source.suggest!(typed, context)).catch((): GlobalSearchHints => ({}))))
    .then(all => {
      if (mine !== hintGeneration) return
      hints.value = { text: typed, chips: all.flatMap(one => one.chips ?? []), completions: all.flatMap(one => one.completions ?? []) }
    })
}

watch([text, caret, () => query.value.scope, show], suggest)

function syncCaret() {
  caret.value = input.value?.selectionStart ?? text.value.length
  scrollX.value = input.value?.scrollLeft ?? 0
}

// Painting ----------------------------------------------------------------

// The first source with `highlight` colours the field. `live` is the field's
// text as shown, an IME's composing included (v-model waits for it to end).
const painter = computed(() => props.sources.find(source => source.highlight)?.highlight ?? null)

// Where the painted line goes, in whole pixels, input and copy alike. Its
// height is the font's own (ascent and descent, as the browser rounds them)
// plus 4: 2px of leading above and below. A half pixel anywhere (an odd
// leading, a centred box) the input and the copy round apart, a pixel off.
const field = ref<HTMLElement | null>(null)
const lineBox = ref<{ line: number; top: number; bottom: number } | null>(null)
const lineStyle = computed(() => (lineBox.value
  ? { '--ik-gsearch-line': `${lineBox.value.line}px`, '--ik-gsearch-line-top': `${lineBox.value.top}px`, '--ik-gsearch-line-bottom': `${lineBox.value.bottom}px` }
  : undefined))

function measureLine() {
  const box = input.value
  if (!painter.value || !box || !field.value) { lineBox.value = null; return }
  const probe = document.createElement('span')
  probe.textContent = 'Xg'
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre'
  probe.style.font = getComputedStyle(box).font
  probe.style.lineHeight = 'normal'
  field.value.append(probe)
  const natural = Math.round(probe.getBoundingClientRect().height)
  probe.remove()
  const height = Math.round(parseFloat(getComputedStyle(box).height))
  const line = natural + 4
  const top = Math.max(0, Math.floor((height - line) / 2))
  lineBox.value = { line, top, bottom: Math.max(0, height - line - top) }
}
watch([show, phone, painter], () => { if (show.value) void nextTick(measureLine) })
if (typeof document !== 'undefined' && document.fonts) void document.fonts.ready.then(() => { if (show.value) measureLine() })
const live = ref('')
const scrollX = ref(0)
watch(text, value => {
  live.value = value
  void nextTick(syncCaret)
})

function onInput() {
  live.value = input.value?.value ?? text.value
  syncCaret()
  syncSoon()
}

// The browser scrolls the field to the caret after the input or keydown
// event, without always firing `scroll` (a held key repeats with no keyup):
// read it again a frame later, and on every selection change in the field.
function syncSoon() {
  // Two frames: the scroll a resize clamps settles after the frame it lands in.
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(() => { syncCaret(); requestAnimationFrame(() => syncCaret()) })
}
function onSelection() {
  if (input.value && document.activeElement === input.value) syncCaret()
}
watch(show, open => {
  if (typeof document === 'undefined') return
  if (open) document.addEventListener('selectionchange', onSelection)
  else document.removeEventListener('selectionchange', onSelection)
}, { immediate: true })
// The field narrows and widens (the spinner comes and goes): the browser then
// clamps its scroll without a `scroll` event.
const resized = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { syncCaret(); syncSoon() }) : null
watch(busy, () => { void nextTick(() => { syncCaret(); syncSoon() }) })
watch(input, (now, before) => {
  if (before) resized?.unobserve(before)
  if (now) resized?.observe(now)
}, { immediate: true })
onBeforeUnmount(() => {
  resized?.disconnect()
  if (typeof document !== 'undefined') document.removeEventListener('selectionchange', onSelection)
})

const paint = computed(() => {
  const value = live.value
  if (!painter.value || !value) return []
  const spans = [...painter.value(value)]
    .map(span => ({ start: Math.max(0, span.start), end: Math.min(value.length, span.end), className: span.className }))
    .filter(span => span.end > span.start)
    .sort((a, b) => a.start - b.start)
  const pieces: { text: string; className: string }[] = []
  let at = 0
  for (const span of spans) {
    if (span.start < at) continue // overlapping: the first wins
    if (span.start > at) pieces.push({ text: value.slice(at, span.start), className: '' })
    pieces.push({ text: value.slice(span.start, span.end), className: span.className })
    at = span.end
  }
  if (at < value.length) pieces.push({ text: value.slice(at), className: '' })
  return pieces
})

/** A suggestion into the field, the caret after it; nothing opens. */
function take(suggestion: GlobalSearchSuggestion) {
  text.value = suggestion.text
  caret.value = suggestion.caret
  chosen.value = null
  void nextTick(() => {
    input.value?.focus({ preventScroll: true })
    input.value?.setSelectionRange(suggestion.caret, suggestion.caret)
  })
}
watch(show, value => {
  if (value) {
    recent.value = recents.read()
    run()
  } else {
    controller?.abort()
    clearTimeout(timer)
    enterPending = null
    cache.clear()
    text.value = ''
    caret.value = 0
    scope.value = null
    scopeNews.value = ''
  }
}, { immediate: true })
watch(() => props.workspace, () => { cache.clear(); recent.value = recents.read() })

// Keys --------------------------------------------------------------------

function move(by: number) {
  const count = rows.value.length
  if (!count) return
  // With nothing marked, Down goes to the first row and Up to the last.
  if (!showsActive.value) choose(by > 0 ? 0 : count - 1)
  else choose((active.value + by + count) % count)
  scrollToActive()
}

function scrollToActive() {
  void nextTick(() => document.getElementById(activeId.value ?? '')?.scrollIntoView({ block: 'nearest' }))
}

function jumpGroup(by: 1 | -1) {
  const groups = shown.value.filter(group => !group.stale)
  const at = groups.findIndex(group => group.rows.some(row => row.index === active.value))
  const next = groups[(at + by + groups.length) % groups.length]
  if (next?.rows[0]) { choose(next.rows[0].index); scrollToActive() }
}

function onKeydown(event: KeyboardEvent) {
  syncSoon()
  if (event.isComposing) return
  if (event.key === 'ArrowDown') { event.preventDefault(); move(1) }
  else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
  else if (event.key === 'PageDown') { event.preventDefault(); jumpGroup(1) }
  else if (event.key === 'PageUp') { event.preventDefault(); jumpGroup(-1) }
  else if (event.key === 'Tab' && !event.shiftKey && completions.value.length) {
    // Tab completes: the suggestion moved to, else the first.
    event.preventDefault()
    const row = activeRow.value
    take(row?.kind === 'suggest' && chosen.value !== null ? row.suggestion : completions.value[0]!)
  } else if (event.key === 'Tab' && !completions.value.length && !phone.value && scopes.value.length > 1
    && !event.ctrlKey && !event.altKey && !event.metaKey) {
    // With nothing to complete, Tab takes the next scope and Shift+Tab the
    // one before, wrapping; the focus and the caret stay in the field. A
    // phone's Tab (a keyboard on a tablet) goes on to the controls.
    event.preventDefault()
    stepScope(event.shiftKey ? -1 : 1)
    scopeNews.value = `${props.scopeLabel}: ${scopeChoices.value.find(one => one.key === scope.value)!.label}`
  } else if (event.key === 'ArrowRight' && hintChips.value.length && atEnd(event.target as HTMLInputElement)) {
    // Past the text's end the chips: Tab is the scope's, so they have a key of their own.
    event.preventDefault()
    hintRow.value?.querySelector<HTMLElement>('.ik-gsearch__hint')?.focus()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    if (busy.value && chosen.value === null) {
      // No row is chosen yet and this text's answer is on its way: wait for it.
      enterPending = { ctrlKey: event.ctrlKey, metaKey: event.metaKey }
      return
    }
    const row = activeRow.value
    if (row) pick(row, event)
  } else if (event.key === 'Escape' && text.value) {
    // The first Escape clears; the dialog's own cancel then closes.
    event.preventDefault()
    event.stopPropagation()
    text.value = ''
  }
}

// A scope taken any other way than Tab clears what Tab said, so the next
// Tab to the same scope changes the status and is said again.
function setScope(key: string | null) {
  scope.value = key
  scopeNews.value = ''
  input.value?.focus({ preventScroll: true })
}

const atEnd = (field: HTMLInputElement) =>
  field.selectionStart === field.value.length && field.selectionEnd === field.value.length

// On a chip: ←/→ to the one before or after, ← from the first and Escape
// back to the field, where the caret was.
function onHintKeydown(event: KeyboardEvent) {
  const chips = [...(hintRow.value?.querySelectorAll<HTMLElement>('.ik-gsearch__hint') ?? [])]
  const at = chips.indexOf(event.target as HTMLElement)
  if (at < 0) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    const next = chips[at + (event.key === 'ArrowRight' ? 1 : -1)]
    if (next) next.focus()
    else if (event.key === 'ArrowLeft') input.value?.focus({ preventScroll: true })
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    input.value?.focus({ preventScroll: true })
  }
}

function stepScope(by: 1 | -1) {
  const choices = scopeChoices.value
  const at = choices.findIndex(one => one.key === scope.value)
  scope.value = choices[(at + by + choices.length) % choices.length]!.key
  scopeNews.value = ''
}

function onScopeKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  stepScope(event.key === 'ArrowRight' ? 1 : -1)
  void nextTick(() => (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
}

function pick(row: Row, event: { ctrlKey: boolean; metaKey: boolean }) {
  if (row.kind === 'suggest') {
    take(row.suggestion)
    return
  }
  const url = row.kind === 'hit' ? row.hit.url : row.url
  // Only this application's paths, as the backend kit allows them.
  if (!isAppPath(url)) return
  if (row.kind === 'hit') {
    recents.add(row.hit)
    emit('pick', row.hit)
  }
  if (event.ctrlKey || event.metaKey) {
    window.open(url, '_blank', 'noopener')
    return
  }
  picked = true
  show.value = false
  if (router) void router.push(url).catch(() => undefined)
  else window.location.assign(url)
}

function close() {
  show.value = false
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
.ik-gsearch {
  --ik-gsearch-width: 640px;
  --ik-gsearch-radius: 14px;
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-strong);
  overflow: visible;
}
.ik-gsearch[open] { display: block; }
.ik-gsearch::backdrop { background: rgba(0, 0, 0, .5); opacity: 0; transition: opacity .18s ease; }
.ik-gsearch--open::backdrop { opacity: 1; }
.ik-gsearch--inline:not(.ik-gsearch--phone)::backdrop { background: rgba(0, 0, 0, .18); }

.ik-gsearch__panel {
  position: absolute;
  top: 12vh;
  left: 50%;
  display: flex;
  flex-direction: column;
  width: min(var(--ik-gsearch-width), calc(100vw - 28px));
  max-height: min(560px, 76vh);
  border: 1px solid var(--color-border);
  border-radius: var(--ik-gsearch-radius);
  background: var(--color-surface-raised);
  box-shadow: 0 30px 80px rgba(0, 0, 0, .5), 0 8px 24px rgba(0, 0, 0, .35);
  opacity: 0;
  transform: translateX(-50%) translateY(-8px) scale(.98);
  transition: opacity .18s ease, transform .18s cubic-bezier(.32, .72, 0, 1);
}
.ik-gsearch--open > .ik-gsearch__panel { opacity: 1; transform: translateX(-50%); }
.ik-gsearch--preview { --ik-gsearch-width: 880px; }
.ik-gsearch--preview .ik-gsearch__panel { height: min(520px, 76vh); }

/* In the shell: beside the sidebar, at its search pill's height. */
.ik-gsearch--inline:not(.ik-gsearch--phone) .ik-gsearch__panel {
  top: 10px;
  left: calc(var(--ik-app-sidebar-width, 200px) + 8px);
  width: min(560px, calc(100vw - var(--ik-app-sidebar-width, 200px) - 24px));
  max-height: calc(100vh - 20px);
  transform: translateX(-6px);
}
.ik-gsearch--inline.ik-gsearch--open:not(.ik-gsearch--phone) > .ik-gsearch__panel { transform: none; }

.ik-gsearch__bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  min-height: 54px;
  border-bottom: 1px solid var(--color-border);
}
.ik-gsearch__glass { flex: none; width: 18px; height: 18px; color: var(--color-text-muted); }
.ik-gsearch__input {
  flex: 1;
  min-width: 0;
  height: 52px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text-strong);
  font: inherit;
  font-size: 17px;
}
.ik-gsearch__input::placeholder { color: var(--color-text-dim, var(--color-text-muted)); }
.ik-gsearch__field { position: relative; display: flex; flex: 1; align-items: center; min-width: 0; }
/* Painted: the input keeps its caret and selection, the copy behind it shows the text. Same face,
   size and no padding on both, so every glyph sits where the input puts its caret. */
.ik-gsearch__input--painted {
  box-sizing: border-box;
  height: 52px;
  padding: var(--ik-gsearch-line-top, 14px) 0 var(--ik-gsearch-line-bottom, 14px);
  line-height: var(--ik-gsearch-line, 24px);
  color: transparent;
  caret-color: var(--color-text-strong);
}
.ik-gsearch__input--painted::selection { color: transparent; background: color-mix(in srgb, var(--color-brand) 35%, transparent); }
/* Input and copy: one line at the same whole-pixel top, no centring (measureLine sets both). A search
   input centres its text in a box of its own and snaps it, a pixel off any copy; painted, the field
   is a text input, whose text keeps to its line height. */
.ik-gsearch__paint {
  position: absolute;
  top: var(--ik-gsearch-line-top, 14px);
  left: 0;
  right: 0;
  height: var(--ik-gsearch-line, 24px);
  overflow: hidden;
  pointer-events: none;
  color: var(--color-text-strong);
  font: inherit;
  font-size: 17px;
  line-height: var(--ik-gsearch-line, 24px);
  white-space: pre;
}
.ik-gsearch__paint-line { display: inline-block; }
.ik-gsearch__input::-webkit-search-decoration,
.ik-gsearch__input::-webkit-search-cancel-button { appearance: none; }
.ik-gsearch kbd {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border: 1px solid var(--color-border);
  border-bottom-width: 2px;
  border-radius: 5px;
  color: var(--color-text-muted);
  font: 11px/1 var(--ik-font-mono, ui-monospace, monospace);
}
.ik-gsearch__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--color-border);
  border-top-color: var(--color-brand);
  border-radius: 50%;
  animation: ik-gsearch-spin .7s linear infinite;
}
@keyframes ik-gsearch-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ik-gsearch__spinner { animation: none; } }
.ik-gsearch__cancel,
.ik-gsearch__back {
  flex: none;
  border: 0;
  background: none;
  color: var(--color-brand);
  font: inherit;
  font-size: 16px;
  padding: 8px 2px;
  cursor: pointer;
}
.ik-gsearch__back { display: grid; place-items: center; width: 36px; height: 36px; margin-left: -8px; color: var(--color-text); }
.ik-gsearch__back svg { width: 20px; height: 20px; }

/* The rows around the results keep their height: with more results than the panel holds only the
   results shrink (a shrunk chips row, a scroller, cut its chips at its border). */
.ik-gsearch__bar, .ik-gsearch__scopes, .ik-gsearch__hints, .ik-gsearch__keys { flex: none; }
.ik-gsearch__scopes {
  display: flex;
  gap: 6px;
  padding: 8px 12px;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--color-border);
}
.ik-gsearch__scope {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.ik-gsearch__scope[aria-checked='true'] {
  border-color: color-mix(in srgb, var(--color-brand) 55%, transparent);
  background: color-mix(in srgb, var(--color-brand) 16%, transparent);
  color: var(--color-text-strong);
}
.ik-gsearch__scope:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 1px; }

/* A suggest source's chips: quiet, they add to the field. */
.ik-gsearch__announce { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ik-gsearch__hints { display: flex; gap: 6px; padding: 7px 12px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--color-border); }
.ik-gsearch__hint {
  flex: none;
  height: 24px;
  padding: 0 8px;
  border: 1px dashed var(--color-border);
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  font: 12px/1 var(--ik-font-mono, ui-monospace, monospace);
  cursor: pointer;
}
.ik-gsearch__hint:hover { color: var(--color-text-strong); border-style: solid; }
.ik-gsearch__hint:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 1px; }
.ik-gsearch__row--hint { min-height: 36px; }
.ik-gsearch__row--hint .ik-gsearch__icon { background: none; }
.ik-gsearch__row--hint .ik-gsearch__title { font-family: var(--ik-font-mono, ui-monospace, monospace); font-size: 13.5px; }

.ik-gsearch__body { display: flex; flex: 1; min-height: 0; }
.ik-gsearch__results { flex: 1; min-width: 0; overflow-x: hidden; overflow-y: auto; padding: 6px 6px 10px; overscroll-behavior: contain; }
.ik-gsearch__group + .ik-gsearch__group { margin-top: 4px; }
.ik-gsearch__heading {
  display: flex;
  justify-content: space-between;
  padding: 10px 10px 4px;
  color: var(--color-text-muted);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.ik-gsearch__count { font-family: var(--ik-font-mono, ui-monospace, monospace); font-weight: 500; letter-spacing: 0; }
.ik-gsearch__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 6px 10px;
  border-radius: 9px;
  cursor: pointer;
}
.ik-gsearch__row--active { background: color-mix(in srgb, var(--color-brand) 14%, transparent); }
.ik-gsearch__row--active .ik-gsearch__icon { color: var(--color-brand); }
.ik-gsearch__icon { display: grid; flex: none; place-items: center; width: 28px; height: 28px; border-radius: 7px; background: var(--color-surface-inset, rgba(255, 255, 255, .05)); color: var(--color-text-muted); }
.ik-gsearch__icon svg { width: 16px; height: 16px; }
.ik-gsearch__row--more .ik-gsearch__icon { background: none; }
/* An earlier text's answer while this one loads: shown, not pickable. */
.ik-gsearch__row--stale { opacity: .5; cursor: default; }
.ik-gsearch__row--more .ik-gsearch__title { color: var(--color-brand); font-size: 13.5px; }
.ik-gsearch__text { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.ik-gsearch__title, .ik-gsearch__subtitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ik-gsearch__title { color: var(--color-text-strong); font-size: 14.5px; }
.ik-gsearch__title mark { background: none; color: inherit; font-weight: 700; text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--color-brand) 70%, transparent); text-underline-offset: 3px; }
.ik-gsearch__subtitle { color: var(--color-text-muted); font-size: 12.5px; }
.ik-gsearch__enter { color: var(--color-text-muted); font-size: 13px; }
.ik-gsearch__note { margin: 2px 10px 6px; overflow-wrap: anywhere; color: var(--color-text-muted); font-size: 12.5px; }
.ik-gsearch__note--warn { color: var(--color-warning, #e8b64c); }
/* A long text without spaces wraps anywhere, at most 2 lines: nothing in the dialog scrolls sideways. */
.ik-gsearch__empty {
  display: -webkit-box;
  margin: 28px 16px;
  overflow: hidden;
  color: var(--color-text-muted);
  text-align: center;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.ik-gsearch__empty--held { visibility: hidden; }

.ik-gsearch__preview {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 300px;
  padding: 20px;
  border-left: 1px solid var(--color-border);
  overflow-y: auto;
}
.ik-gsearch__preview-icon { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 10; border-radius: 10px; background: var(--color-surface-inset, rgba(255, 255, 255, .04)); color: var(--color-text-muted); }
.ik-gsearch__preview-icon svg { width: 40px; height: 40px; }
.ik-gsearch__preview-title { margin: 14px 0 2px; font-size: 17px; font-weight: 600; }
.ik-gsearch__preview-sub { margin: 0 0 12px; color: var(--color-text-muted); font-size: 13px; }
.ik-gsearch__preview-empty { margin: auto 0; color: var(--color-text-muted); font-size: 13px; text-align: center; }
.ik-gsearch__meta { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 0; font-size: 13px; }
.ik-gsearch__meta dt { color: var(--color-text-muted); }
.ik-gsearch__meta dd { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ik-gsearch__keys {
  display: flex;
  gap: 16px;
  padding: 9px 14px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: 12px;
}
.ik-gsearch__keys span { display: inline-flex; align-items: center; gap: 4px; }
.ik-gsearch__keys-end { margin-left: auto; }

/* A phone: the whole visual viewport, above the keyboard. */
.ik-gsearch--phone .ik-gsearch__panel {
  top: 0;
  left: 0;
  width: 100%;
  height: var(--ik-visual-viewport-height, 100dvh);
  max-height: none;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  transform: translateY(12px);
  padding-top: env(safe-area-inset-top);
}
.ik-gsearch--phone.ik-gsearch--open > .ik-gsearch__panel { transform: none; }
.ik-gsearch--phone .ik-gsearch__bar { min-height: 57px; padding: 0 12px 0 16px; }
.ik-gsearch--phone .ik-gsearch__input,
.ik-gsearch--phone .ik-gsearch__paint { font-size: 16px; } /* 16px: iOS does not zoom in */
/* Painted in the 57px phone bar: the field fills it (a 52px one would sit 2.5px down). */
.ik-gsearch--phone .ik-gsearch__input--painted { height: 57px; }
.ik-gsearch--phone .ik-gsearch__row { min-height: 52px; }
/* The phone sheet of 'preview': the field at the thumb, results above it. */
.ik-gsearch--phone.ik-gsearch--preview .ik-gsearch__panel {
  top: auto;
  bottom: var(--ik-keyboard-inset, 0px);
  height: min(78dvh, calc(var(--ik-visual-viewport-height, 100dvh) - 24px));
  flex-direction: column-reverse;
  border-top: 1px solid var(--color-border);
  border-radius: 16px 16px 0 0;
  padding: 0 0 env(safe-area-inset-bottom);
}
.ik-gsearch--phone.ik-gsearch--preview .ik-gsearch__bar { border-top: 1px solid var(--color-border); border-bottom: 0; }
.ik-gsearch--phone.ik-gsearch--preview .ik-gsearch__scopes { border-top: 1px solid var(--color-border); border-bottom: 0; }
.ik-gsearch--phone.ik-gsearch--preview .ik-gsearch__results { display: flex; flex-direction: column-reverse; }
.ik-gsearch--phone.ik-gsearch--preview .ik-gsearch__results > * { flex: none; }
/* 'inline' on a phone: the top bar turned field, in the bar's colours. */
.ik-gsearch--phone.ik-gsearch--inline .ik-gsearch__bar { background: var(--ik-app-chrome, var(--color-surface-0)); }
</style>

# Global search ("/")

`AppScaffold`'s `search` prop turns on the shell's search on every signed-in page:

- On a desktop, the sidebar shows "Search /" under the brand; collapsed, it shows only the magnifier.
- On a phone, a magnifier sits in the top bar. The tap focuses a hidden field inside the gesture, so
  iOS raises the keyboard. Focus then moves on to the dialog's field, and the keyboard stays up.
  Closed, the dialog gives the focus back to the magnifier.
- `/` opens the search. It doesn't while you're in a field, a menu or another dialog, with Ctrl,
  Alt or Meta held, or while an IME is composing.
- `Ctrl K` / `⌘ K` opens it from anywhere, fields included, and a second press closes it. Neither
  key opens it over another dialog, or when a page component already handled the key. On a Mac,
  `Ctrl K` in a text field stays the system's "delete to the end of the line"; `⌘ K` opens it there.
- Both are read by the key's place too (`event.code` `Slash`, `KeyK`), with no setting, for the
  layouts where they type something else: on a Ukrainian or Russian layout the `/` key types `.`
  and K types `л`. Only there: K's place counts when it types no Latin letter (Bépo's S, Colemak's
  E stay theirs), the slash's place when it types `.` (German `-`, AZERTY `!` stay text), and not
  shifted. The trigger's hint stays "/".

```ts
import { createApiSearchSource, navSearchSource } from '@inator3000/ui-kit/v2'

const search = [
  // GET /api/search of the backend kit (inator_backend_kit.search), one group per provider
  createApiSearchSource({ request: searchRequest, scopes: [{ key: 'things', label: 'Things' }, …] }),
  // the menu's route entries, matched in the browser, no request
  navSearchSource([...nav, settingsEntry]),
]
```

```vue
<AppScaffold :search="search" search-namespace="thinginator" search-placeholder="Search things…" … />
```

## The dialog (`GlobalSearch`)

- The field is a combobox and the results are a listbox, with one `group` per provider. Focus
  never leaves the field.
  - `↑`/`↓` move through the rows and wrap. `PageDown`/`PageUp` jump a group.
  - `Enter` opens the active row, and `Ctrl`/`⌘ Enter` opens it in a new tab.
  - A pick (`Enter`, a click) opens its page with the focus on no control, as a page just
    loaded (2.43.1). Until then the focus went back to whatever had it as the search opened: once
    the sidebar's Search had it (a click on it, `Esc` after that), it kept it from page to page,
    and every `/` and `Enter` put it back there, ringed. `Esc`, Cancel and a click outside still
    give the focus back.
  - `Esc` clears the text, then closes.
  - With nothing to complete, `Tab` takes the next scope chip (All, then one per provider) and
    `Shift Tab` the one before, both wrapping; the focus and the caret stay in the field (1.92.2;
    until then `Tab` moved the focus to the chips). A polite status says the scope taken ("Search
    in: Lists"). A focused scope chip still moves with the arrows, and a click on one takes it. On a
    phone `Tab` goes on to the controls as before.
  - Typing `things: ssd` scopes the search the same way. A key that isn't a scope stays text, so
    `class:server` reaches the provider.
- Local sources answer at once. Remote ones are asked 250 ms after the typing stops
  (`debounceMs`; earlier releases: 120 ms), and the request in flight is aborted. backend-kit's
  `GET /search` (2.12.0 and later) stops the work for it too. The aborted request's search is cancelled, and
  `createApiSearchSource` sends its search box's id (`client`, one per page load), so a newer
  search from the same box cancels the older one still running even behind a proxy. Another
  tab's search is left alone. The cancelled one answers 409 `search_cancelled`, which the dialog
  never shows: its fetch was aborted. An older backend ignores `client`. Each text's answer is kept while the dialog is open. While the
  current text's answer is on its way, the last text's rows stay on screen, dimmed and inert: no
  arrow, click or `Enter` reaches them and they make no top hit. No row shows as chosen then
  until you move to one: `Enter` waits for the answer and opens its first row, and a row you
  arrowed or pointed to opens at once and stays chosen when the answer lands. A move after
  `Enter` cancels the wait. With nothing marked, `↓` goes to the first row and `↑` to the last.
- While an answer loads, the results area keeps the height it had (at least that of "Nothing
  found"), so the dialog doesn't jump; the spinner is in the field. "Nothing found for …" wraps
  anywhere and stops at 2 lines with an ellipsis: nothing in the results scrolls sideways.
- A scope another source owns (`pages: …`) sends no request. The field takes at most 200
  characters, as much as the backend reads.
- With no text, the dialog shows the last picks of this application and workspace (in
  `localStorage`, at most 8, forgotten on sign-out), then the pages.
- A lone exact title (score 1) across the groups leads as "Top hit".
- On a 429 it says when to try again, and it says so when the server can't be reached. The pages
  still answer either way.
- `searchLayout`:
  - `palette` (default): a 640 px dialog under the top; full screen on a phone.
  - `preview`: an 880 px dialog with the active row's `meta` beside the list (a `#preview` slot
    for an app's own); on a phone, a bottom sheet with its field at the thumb.
  - `inline`: a panel beside the sidebar; on a phone, the top bar turns into the field.

The hit URLs must be app paths (`isAppPath`): they start with `/`, with no second `/` at the start,
no `\` and no control character, which a browser can read as another origin (`/\host`,
`/<TAB>/host`). The dialog opens no other hit or recent, as the backend kit's `app_path_problem`
refuses them.

## Hints, saved searches and pages (all optional)

A source can do three more things. A source that does none of them leaves the dialog as described
above.

- `suggest(text, { caret, scope, signal })` returns `{ chips?, completions? }`, each a list of
  `{ label, detail?, text, caret }`: the field's whole text once taken, and where the caret goes.
  - `chips` are a quiet row under the field, usually the empty field's operators (`class:`,
    `tag:`…). A click puts one in the field. From the keyboard, `→` with the caret at the text's end
    moves to the first chip (the key strip says `→ chips`); there `←`/`→` move between them, `←` from
    the first or `Esc` goes back to the field, and `Enter` puts the chip in the field.
  - `completions` come first in the results as "Suggestions" (`cla` → `class:`, `class:` → the
    workspace's classes). The arrows reach them. `Enter` or a click on one, or `Tab` (the one
    moved to, else the first), puts it in the field. Nothing opens, and the focus and caret stay in
    the field. While nothing is chosen, `Enter` still opens the first result, so a word that begins
    like a key (`st…`) is never taken away. With completions, the key strip says `Tab complete`.
  - It is asked on every change of the text, the caret or the scope. An answer for an earlier text
    is never shown.
  - While completions show, a group with no hits and only a notice ("Read as plain text" for a
    half-typed `class:`) is left out. A group's error still shows. A source can wrap the API one: `{ ...createApiSearchSource(…), suggest }`.
- `highlight(text)` returns `{ start, end, className }[]`: coloured stretches of the field's text
  (`class:` as a key, `server` as its value), as classes the application styles. The first source
  with it paints the field. A copy of the text sits behind the input, which keeps its own text
  transparent, its caret, its selection and an IME's composing. The copy shows what is being
  composed and scrolls with a long text. Without a `highlight` source the field is a plain input.
- `empty: true`: the source is also asked with the empty text, at once (saved searches). The
  others are only asked once there is text.
- `navSearchSource(nav, { empty, words })`:
  - `empty: 'scope'`, the default, keeps the page list off the empty field in All, so the dialog
    opens on the recents rather than every page of the menu. The Pages scope still lists them
    all, and a typed name still finds one. `empty: 'all'` lists every page in All too (the
    default of earlier releases).
  - `words(text)` is the part a page name is matched by. An app with a query language passes its
    free words, so `class:server set` still finds Settings and `class:server` alone finds no page.

# Selection: picked rows, "Select all N", and what an action goes by

A list whose rows can be picked for a bulk action holds what is picked in
`useRowSelection`, enters and leaves selection with `useSelectionMode`, and
shows the `SelectionBar` while rows are picked. The kit's settings lists
(API tokens, Invites, Members, Users) and an application's own list (the
Things page) use the same three. This page is the contract a bulk action
builds on.

## `useRowSelection(found, shown, canPick?, options?)`

- `found`: every row the list's filter and search find that is loaded.
  `shown`: the rows as drawn (a shift-pick picks the run of `shown` since
  the last one picked). Rows are anything with a string `id`.
- `canPick(row)`: false for a row no bulk action applies to (a used
  invite). It is never picked and never counted in. A loaded row it
  refuses is left out of "all" (sent in `excludeIds`); a row not loaded
  cannot be asked, so `matchAll` is for a list where an action applies to
  every row the search finds (Thinginator's Things for an owner or an
  editor), or whose `total` already counts only those (the server's search
  filtered as `canPick` is) and whose server applies the same filter as it
  finds the search again. Otherwise `count` and `allCount` are an upper
  bound the server cannot confirm.
- `options.total`: how many rows the search finds on the server, loaded or
  not (a paged list), `null` while unknown. More found than loaded makes
  `partial` true.
- `options.matchAll`: the list can act on its whole search (its server takes
  an action by search, below). With `partial`, Select all then picks every
  row the search finds, loaded or not. Off, Select all picks the loaded
  rows only.
- `options.search`: what the search is: a ref, a computed, or a getter of
  its words and filters (a getter may build a new object on each read, as
  the parameters a page sends for its list). "All" ends when what it reads
  changes, not on each read: what Select all picked is picked no more; rows
  picked one by one that are still found stay picked. Leave out the page or
  cursor: with them a page appended would end "all".

It returns:

| | |
| --- | --- |
| `picked` | `Ref<Set<string>>`: the ids picked among the loaded rows. Under "all", rows loaded later come in picked, unless they were let go. |
| `pickedItems` | The loaded rows picked, in `found`'s order. |
| `pick(row, on, range?)` | Picks or lets go of one row (a run with `range`). Under "all", letting a row go leaves it out of the search (`excluded`); picking it again takes it back. |
| `pickAll(on)` | Select all / Clear. `on` with `matchAll` and `partial` turns "all" on. Off ends it. |
| `all` | Readonly: Select all is picking the whole search. |
| `excluded` | Readonly `Set<string>`: rows let go under "all". |
| `count` | How many are picked: under "all" the total less the rows left out (let go, or loaded rows `canPick` refuses); otherwise `pickedItems.length`. What the bar says ("212 selected") and what the action's question counts. |
| `allCount` | How many Select all picks: the total less the loaded rows `canPick` refuses under `matchAll` and `partial`, the pickable loaded rows otherwise. Pass it to `SelectionBar`'s `allCount` ("Select all 214"). |
| `allPicked`, `somePicked` | For Select all / Clear and a header's check. Under "all", `allPicked` holds until a row is let go. |
| `scope` | What an action goes by (`SelectionScope`): `{ kind: 'ids', ids }`, or `{ kind: 'search', excludeIds, count }` under "all". |
| `partial`, `loadedOf` | `loadedOf` ("8 loaded of 214") is deprecated: say how many Select all picks instead. |

`useSelectionMode(selection, phone, open)` enters selection (Select, a
shift-click, a long press on a phone) and leaves it (Done, Esc): leaving
clears the selection, "all" included.

## An action by search

Under `scope.kind === 'search'` an action is not a list of ids: the page
sends its server the search as it asked for the list (the same
parameters), the ids left out (`excludeIds`), and the count it showed
(`count`, "Move 212 things"). The server:

1. finds the search again as it applies the action (under whatever lock
   its single-row commands take), less the ids left out, and less the rows
   the action does not apply to by the same rule as the page's `canPick`;
2. refuses with a conflict and the count it found now when that differs from
   `count` (a row added, changed or removed meanwhile): nothing is changed,
   and the page says so and asks again with the new count;
3. applies the action to every row found in one transaction: one row
   refused fails the action whole, nothing is changed;
4. answers how many it changed.

Thinginator's `POST /api/things:bulk-search` (`{ action, search, exclude_ids,
count, … }`, 409 `thing.bulk_count_changed` with `params.count`) is the
first; a bulk edit of fields goes by the same `scope`.

Under `scope.kind === 'ids'` (rows picked one by one, or everything is
loaded) the action goes by the ids, as before.

## `SelectionBar`

`count` from `useRowSelection`'s `count`, `allPicked`, `allCount` (with
`matchAll`: Select all reads "Select all 214"; `selectAllCountLabel(n)` its
words). The button keeps the room of four digits, so nothing moves while the
count grows as pages load or Select all turns to Clear.

## Keys over the list

`useListKeys(container, options)` moves the keyboard over a list's items:
one item in the Tab order (a roving tabindex), ↑/↓ (and ←/→ with
`layout: 'grid'`, ↓ to the item under as the grid is laid out now), Home and
End, Enter opens (`open`, or the item's own: a link opens, a button
presses), and in selection mode (`selecting`) Space picks (`toggle`, or the
item's click). A paged list keeps the keys on their item across a new page
(`keyOf`, or the item's `data-key`); the item the keyboard stands on wears
the kit's ring. `CardRows` uses it for its rows that open something
(`keys`, on by default), and the settings lists for their table rows.
Page Up and Page Down move a screen at a time (the same column in a grid);
a move scrolls only as far as the item needs (`block: 'nearest'`).
`layout: 'tree'` walks a tree's rows: → opens a closed item
(`aria-expanded="false"`, `expand(item, true)`) and goes into an open one, ←
closes an open one and goes up from any other (`aria-level`). The focus is
the item's own (a roving tabindex, no `aria-activedescendant`): links stay
links, a tree's rows treeitems.

### The page's list

With `page` (`{ search, remember }`, or `true`) a list's keys work from
anywhere on its page, as long as the focus is not in a field (an input, a
textarea, a select, a contenteditable) and no menu, listbox or dialog is
open:

- The first arrow only puts the focus on an item: the one worked on last
  (focused, clicked or opened; kept in this tab under `remember`, so Back
  from its page comes back to it) if it is in view, else the first item in
  view, not the first of the list. Nothing scrolls. The next arrow moves.
- `search`, the page's search field (an element, a component or a
  selector): ↓ in it goes into the list (the first item in view, unless its
  suggestions are open), ↑ from the list's first item (a grid's first row)
  and Esc from an item come back to it (Esc leaves selection mode first),
  "/" goes to it from anywhere outside a field: on such a page "/" is the
  list's search, Ctrl K / ⌘ K the shell's global one. "/" is the shell's
  key (`searchShortcut`): the slash key by its place too, where a layout
  types "." there (Ukrainian, Russian).

### Keys and the selection

`useSelectionMode(...).listKeys(find)` is the selection's part of the
list's options (`find` names an item's row): Space picks the item or lets it
go, entering selection mode as a shift-click does; Shift with a move picks
the run from the item the Shift run began on to the one come to, and moving
back lets go of what the run picked past it (a row picked before the run
stays). Any other key or focus ends the run. In
selection mode Enter is the item's own (it picks); out of it Enter opens.

```ts
const mode = useSelectionMode(sel, phone, openRow)
useListKeys(grid, {
  layout: 'grid',
  page: { search: searchField, remember: 'things' },
  open: item => openRow(rowOf(item)),
  ...mode.listKeys(rowOf),
})
```

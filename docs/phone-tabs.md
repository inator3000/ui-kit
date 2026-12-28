# Phone tab bar

`AppScaffold`'s `phoneTabs` prop replaces the phone's ☰ and drawer with a tab bar at the foot of the
screen (767px and narrower). It is opt-in: without it the phone keeps the ☰, and the desktop is
the same either way (sidebar, account menu).

```vue
<AppScaffold
  phone-tabs
  phone-tabs-more="always"
  phone-tabs-style="floating"
  :nav="nav"
  :bottom-nav="bottomNav"
  …
/>
```

```ts
import { menuItem, navIcons } from '@inator3000/ui-kit/v2'

const tab = { phoneTab: true }
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard, tab),
  menuItem('Things', '/things', navIcons.inventory, tab),
  menuItem('Lists', '/lists', navIcons.lists, tab),
  menuItem('Maintenance', '/maintenance', navIcons.tasks, { badge: overdue, ...tab }),
  menuItem('Classes', '/classes', navIcons.categories), // in More
]
```

## Which entries are tabs

The bar has five slots at most (`PHONE_TAB_SLOTS`). `phoneTabs(nav, options)` is the split the
scaffold uses, exported for tests and for apps that want to know it:

- Routes are candidates. Groups (`menuGroup`) and actions (a key without `/`) never take a slot:
  they live in More.
- A page inside a group takes a slot only when it is marked `phoneTab` (2.38.0). The group then
  keeps its other pages in More, and leaves More when all of them are tabs; the desktop sidebar
  still draws it whole. Netruninator's nav is two groups, so its tabs are pages of them:
  ```ts
  menuGroup('Domains', '__domains', navIcons.domains, [
    menuItem('Inventory', '/domains', navIcons.domains, tab), // a tab
    menuItem('Scan', '/domain-scan', navIcons.search),         // in More, under Domains
  ])
  ```
- With `phoneTabsMore="auto"` (the default), when every entry is a route and they all fit, they are
  all tabs and there is no More. The account then opens from a button in the top bar.
- Without an `account` there is no such button, so the scaffold calls the split with
  `more: 'always'` whenever `bottomNav` has entries: Settings and Sign out are always reachable.
  `phoneTabs()` itself has no account input; call it with `more: 'always'` to get the scaffold's
  split in that case.
- Otherwise four slots go to the entries marked `menuItem(…, { phoneTab: true })` (the first four
  top-level routes when none is marked) and the fifth is More. `phoneTabsMore="always"` keeps More even when
  everything would fit, so Settings and the account always sit in the same place.
- `phoneAction` (a `NavItem`) puts a centre "+" in the bar and takes one slot.
- `bottomNav` (Settings, Sign out) is never counted: it is in More.

A tab's badge rides its icon. More shows a dot while an entry inside it has a badge.

## More

More opens a bottom sheet (`AppMoreSheet`, a native modal `<dialog>`):

An application's `#notice` line (AppScaffold; a demo's "resets hourly"), when there is one, comes first, above the account, at most three short lines.

1. The account on top. Its row folds the workspaces and `workspaceNav` (Manage workspaces) out
   under it. A long workspace list scrolls on its own and opens with the current one in view.
   As in the desktop account menu, the workspaces are listed when there are two or more, or when
   `workspaceNav` has an entry: a single workspace is then listed too, checked as the one in use.
2. The pages that have no tab, in a card that scrolls inside itself when there are many. A nav
   group is one row that folds its pages out, and it opens with the sheet when it holds the
   current page.
3. Settings and Sign out in the last card, always in view however long the lists are.

The scrolling lists are a whole number of rows plus half a row high (n+½), so the cut row shows
there is more. Their heights come from the screen's height and do not change while the sheet is
open.

Sign out in More asks first (the kit's confirm sheet). The words are props: `signOutConfirmTitle`,
`signOutConfirmText`, `signOutConfirmLabel`. `moreLabel` names the More tab and its sheet.

## A bar of the page's own

A page's `position: fixed` bar (an editor's Save) is held to the page on a phone, by the pull to
refresh around it, and stands at the end of a long one. With `pageFixedToScreen` on `AppScaffold`
it is held to the screen, as on a desktop. Give it `bottom: var(--ik-app-tabs-height, 0px)` first:
at `bottom: 0` the tab bar covers it. `--ik-page-bottom` on the page keeps its last row clear of both.

## Styles

- `phoneTabsStyle="docked"` (the default): a strip along the foot, over the safe area.
- `phoneTabsStyle="floating"`: a fully rounded pill (48px tabs, at most 420px wide) inset from
  the edges and the foot, with a sliding pill behind the current tab. The page scrolls on under it; the pane is padded by
  `--ik-app-tabs-height`, so the last row and a `PageAction` clear the bar. The bar and its More
  panel are solid (1.92.1; glass until then): the raised surface, a subtle 1px edge, no backdrop
  filter, and one soft low shadow on both (`--ik-app-float-shadow`). The panel stands on the
  bar's left and right edges at every width, and the corners inside them are concentric: the
  tabs sit 3px in from every side of the bar, More's cards 9px in from the panel's on a radius
  9px less than its 24px, and their press, current-page and focus pills 3px further in on one
  3px less.

The bar hides while the on-screen keyboard is up. Every label keeps `--ik-app-tabs-label-pad`
clear on both sides inside its slot and the current tab's pill (10px floating, clear of the pill's
curve; 4px docked; 2.56.1). The slots are equal while every label fits its share; a longer label
("Maintenance") widens its own slot, and so its pill, and the others share the rest. Only when the
labels cannot all fit (a 320px phone with the phone's text scaling up) do they shrink, every one by
the same ratio, down to 9px, past which they end in an ellipsis inside their padding. An icon (44px)
or the centre "+" is a slot's least. Page changes fade in (`PageShell`), except with reduced motion.

## Desktop account menu

On a desktop the account menu (`AppAccount`) is unchanged for up to seven workspaces. With more,
the workspace list scrolls on its own, 7½ rows high so the cut row shows there is more, and the
menu opens with the current workspace in view. Manage workspaces, Settings and Sign out stay
under it; in a short window the list gives way first, down to 2½ rows.

The docs site's `#phone-tabs/full` opens the example on the whole screen. Add `?ws=20`,
`?pages=12` or `?groups=1` to see long lists.

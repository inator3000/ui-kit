<script setup lang="ts">
import Example from '../components/Example.vue'
import ActionMenuExample from '../examples/ActionMenuExample.vue'
import ActionMenuSource from '../examples/ActionMenuExample.vue?raw'
</script>

<template>
  <h1>ActionMenu</h1>
  <p class="lead">
    A button that opens a menu of what can be done to the thing beside it: the ⋮ at a row's end, in a
    page header, in a card's header; or a labelled one ("Export"). The root's <code>ActionMenu</code>
    was naive-ui's dropdown with a sheet of its own on a phone; this one is the kit's <code>Button</code>
    with a popover of the kit's list panel, and on a phone an action sheet on a native
    <code>&lt;dialog&gt;</code>.
  </p>
  <pre class="ex__code"><code>import { ActionMenu, type ActionMenuOption } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>ActionMenu</code></td>
        <td><code>options</code>, <code>aria-label</code> ("Actions"), <code>label</code>, <code>variant</code> soft · quiet · primary, <code>size</code>, <code>disabled</code>, <code>cancel-label</code> ("Cancel"), <code>mobile-sheet</code>, <code>submenu</code> flyout · drill, <code>back-label</code> ("Back", drill only), <code>align</code> end · start</td>
        <td><code>#icon</code> (a 16px glyph in the ⋮'s place); <code>select(key, item)</code></td>
        <td>The trigger is a <code>Button</code>: a ⋮ alone named by <code>aria-label</code>, or one with <code>label</code>'s words (and the <code>#icon</code> before them). The menu opens under its right end (its left with <code>align="start"</code>), 4px below, 160px wide at the least; a label too long for it is cut with an ellipsis, never scrolled sideways, and says itself whole in a tooltip (so does a cut <code>label</code> on the button); rows 34px in the kit's list panel; it flips above the button where the screen below is short, slides left to stay 8px inside the viewport, and closes when its button scrolls out of sight. On the top layer, so it opens inside a <code>Modal</code> and nothing clips it. On a phone (767px and under) an action sheet at the bottom of the screen instead, titled with <code>aria-label</code>, 48px rows and a Cancel row last; Cancel, the scrim and Escape slide it out, a choice closes it at once; <code>mobile-sheet="false"</code> keeps the popover there. A menu whose rows all fit has no scrollbar; one taller than the room it has scrolls. Opened with a click or a tap, the first row has focus but no ring until a key is pressed in the menu (Shift or Control alone is not one); opened from the keyboard it has the ring. Choosing closes the menu and puts focus back on the button first, then emits <code>select</code> with the item's key and the item and runs the item's <code>onSelect</code>: a <code>ConfirmDialog</code> the page opens on it takes focus from the button, and gives it back there.</td>
      </tr>
      <tr>
        <td><code>ActionMenuOption</code></td>
        <td colspan="2">an item: <code>key</code>, <code>label</code>, <code>icon</code>, <code>tone</code> danger, <code>disabled</code>, <code>to</code>, <code>children</code>, <code>onSelect</code>; <code>{ type: 'divider', key }</code>; <code>{ type: 'group', key, label, children }</code></td>
        <td>An item is a <code>menuitem</code>: a button, or a link when it has <code>to</code> (a modified click opens it in a new tab and leaves the menu open). <code>tone: 'danger'</code> colours it red (a Delete); <code>disabled</code> dims it and the arrows skip it. A divider is a 1px line; a group is a heading in small capitals over its items. Keys of items in different groups may repeat. An item with <code>children</code> is a submenu: its row has a chevron at its end and <code>aria-haspopup="menu"</code>. By default (<code>submenu="flyout"</code>) its children open beside the menu, which stays shown: a second list panel 4px to the right of the menu, its first row level with the submenu's row, on the left when the right has no room, kept 8px inside the viewport. It opens under the mouse after 150ms on the row, at once on a click (focus on its first child); the row stays lit with <code>aria-expanded="true"</code> and <code>aria-controls</code> the flyout, a <code>role="menu"</code> named after it. Resting on another row closes it; the mouse may cross rows on its way into it (it waits 300ms while the mouse heads its way). With <code>submenu="drill"</code> choosing the row shows its children in the same panel under a Back row and a line, with focus on the first; Back goes up, focus on its row again. The phone's sheet always drills in. The row itself emits nothing; a child chosen closes the menu (and its flyouts) and emits <code>select</code> with the child's key.</td>
      </tr>
    </tbody>
  </table>

  <h2>Keyboard</h2>
  <table>
    <thead><tr><th>Key</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td>Enter, Space, ArrowDown on the button</td><td>Opens the menu with the first item focused; ArrowUp with the last.</td></tr>
      <tr><td>ArrowDown, ArrowUp</td><td>The next or previous enabled item, wrapping at the ends; Home and End to the first and last.</td></tr>
      <tr><td>Enter, Space</td><td>Chooses the focused item (follows its route for one with <code>to</code>).</td></tr>
      <tr><td>ArrowRight on a submenu's row</td><td>Opens its flyout, or goes into it with <code>submenu="drill"</code> (as Enter and Space do), focus on its first item.</td></tr>
      <tr><td>ArrowLeft in a submenu</td><td>Closes the flyout (or goes back up a level), focus on the submenu's row.</td></tr>
      <tr><td>Escape</td><td>In a submenu, closes its flyout (or goes back up a level), focus on its row; at the top, closes the menu and focus is back on the button.</td></tr>
      <tr><td>Tab</td><td>Closes the menu and moves on to the next control after the button. In the sheet, Tab stays in the dialog (to the Cancel row and round).</td></tr>
    </tbody>
  </table>
  <p>
    A click outside closes the menu without moving focus. The button has <code>aria-haspopup="menu"</code>,
    <code>aria-expanded</code> and <code>aria-controls</code>; the menu is <code>role="menu"</code> named by
    <code>aria-label</code>, a divider a <code>separator</code>. In a <code>Row</code>'s <code>#actions</code> the
    ⋮ shows under the pointer and keeps the row's actions shown while the menu holds focus.
  </p>

  <h2>Not ported</h2>
  <p>
    The root's <code>#trigger</code> slot: the trigger is the kit's <code>Button</code>, and its look is
    <code>variant</code>, <code>size</code> and <code>#icon</code> (thinginator's quiet small ⋮ at a timeline
    entry's end is <code>variant="quiet" size="small"</code>; its ⋮ in an <code>Icon</code> is the default).
    <code>trigger</code> hover · focus · manual, <code>placement</code> (the menu is always under the
    button's right end, flipped above when it must) and <code>v-model:show</code>: no application passes them.
    naive-ui's option fields (<code>show</code>, <code>type: 'render'</code>, a function <code>label</code>,
    naive's own <code>children</code>: here the kit's flyout, or its drill-in): a label is a string, a group is <code>type: 'group'</code>, an option not
    to show is left out of the array.
  </p>

  <h2>Examples</h2>
  <Example title="ActionMenu" description="A ⋮ in a page header; a quiet small one at each row's end with icons, a submenu (Mark as), a group, a divider, a link and a danger row (the second row's Duplicate is disabled); a labelled one. Narrow the window to a phone's width and each opens as a sheet." :code="ActionMenuSource" width="full">
    <ActionMenuExample />
  </Example>
</template>

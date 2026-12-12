<script setup lang="ts">
import Example from '../components/Example.vue'
import RowsBasic from '../examples/RowsBasic.vue'
import RowsBasicSource from '../examples/RowsBasic.vue?raw'
import RowsLinks from '../examples/RowsLinks.vue'
import RowsLinksSource from '../examples/RowsLinks.vue?raw'
import RowsByDay from '../examples/RowsByDay.vue'
import RowsByDaySource from '../examples/RowsByDay.vue?raw'
import ReorderExample from '../examples/ReorderExample.vue'
import ReorderSource from '../examples/ReorderExample.vue?raw'
import SelectionBarExample from '../examples/SelectionBarExample.vue'
import SelectionBarSource from '../examples/SelectionBarExample.vue?raw'
</script>

<template>
  <h1>Rows</h1>
  <p class="lead">
    A list inside a card: <code>CardRows</code> holds <code>Row</code>s edge to edge on the card's
    inset, with no line between them. A row is one button, or one link; its actions show on hover
    with a mouse and always on a touch screen.
  </p>
  <pre class="ex__code"><code>import { CardRows, DateGroupHeader, Row, RowTile } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>CardRows</code></td><td>—</td><td>default</td><td>Rows on the card's inset; half a step above the first and under the last, so with a row's own half step the step holds. A content before or after keeps only its half so there is one step between them.</td></tr>
      <tr><td><code>Row</code></td><td><code>interactive</code>, <code>disabled</code>, <code>to</code>, <code>indent</code>, <code>ariaLabel</code></td><td><code>#leading</code>, default, <code>#trailing</code>, <code>#actions</code></td><td>One button, or one link with <code>to</code> (a new tab on a modified or middle click; <code>activate</code> only on a plain one). 10px above and below; half a card step (8px) inside <code>CardRows</code>, hover underlay inside the inset.</td></tr>
      <tr><td><code>DateGroupHeader</code></td><td><code>title</code>, <code>count</code>, <code>sticky</code></td><td><code>#title</code>, <code>#meta</code>, <code>#actions</code></td><td>A day's band between the day's <code>CardRows</code> in one card: edge to edge, the title and the count beside it on the card's inset, actions at the right end. The rows keep half a step from it on either side, as from the card's ends. <code>sticky</code> holds it at the top of the page (<code>--ik-date-group-sticky-top</code>) while its day passes.</td></tr>
      <tr><td><code>RowTile</code></td><td><code>dashed</code></td><td>default</td><td>A 36px tile for the leading icon, so every list's rows line up; <code>dashed</code> for a row that adds something.</td></tr>
    </tbody>
  </table>

  <h2>Tokens</h2>
  <table>
    <thead><tr><th>Token</th><th>Default</th><th></th></tr></thead>
    <tbody>
      <tr><td><code>--ik-row-block</code></td><td>10px · half <code>--ik-card-step</code> inside <code>CardRows</code></td><td>Above and below a row.</td></tr>
      <tr><td><code>--ik-row-inset</code></td><td>12px · the card's inset inside <code>CardRows</code></td><td></td></tr>
      <tr><td><code>--ik-row-gap</code></td><td>12px</td><td>Between the tile, the content and the trailing figure.</td></tr>
      <tr><td><code>--ik-row-hover</code></td><td>rgba(255,255,255,.045)</td><td>The underlay under the pointer.</td></tr>
      <tr><td><code>--ik-row-underlay-inset</code></td><td>0 · half <code>--ik-card-step</code> (8px) inside <code>CardRows</code></td><td>How far the underlay stays in from the row's sides.</td></tr>
      <tr><td><code>--ik-row-tile</code></td><td>36px</td><td></td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Documents" description="Rows with a tile, a name and a meta line; an action per row, shown on hover (on this page: hover a row)." :code="RowsBasicSource">
    <RowsBasic />
  </Example>
  <Example title="Links and an add row" description="Rows as links with a trailing chevron; the last row adds, with a dashed tile." :code="RowsLinksSource">
    <RowsLinks />
  </Example>
  <Example title="Grouped by day" description="A history: a DateGroupHeader per day with its count, the day's rows under it, a step from the band on either side." :code="RowsByDaySource">
    <RowsByDay />
  </Example>

  <h2>Own order: <code>useReorder</code></h2>
  <p>
    Drag to put rows or tiles in another order. The item is lifted under the pointer (raised with a
    shadow, the same for a row and a tile), a dashed slot shows where it will land and the others slide
    aside (180ms, at once under reduced motion); on the drop it settles into the slot and
    <code>onMove(from, to)</code> is the application's to commit: at once, then saved, the old order put
    back if saving fails. A mouse or a pen drags after 5px, so a click still clicks and a link still goes;
    a finger after a long press, or at once on a <code>handle</code> (<code>.ik-reorder-handle</code>
    makes it touch's). Escape puts it back; at a scroller's edge the page scrolls. A press on a control
    in the item (its ⋮) is the control's. <code>move(from, to)</code> is the same move for the Move up and
    Move down buttons, which stay the keyboard's way; either is told to a screen reader.
    <code>setLiftedDragImage(event, element)</code> gives the browser's own drag and drop the same
    lifted look, for a drag between two different places.
  </p>
  <pre class="ex__code"><code>const reorder = useReorder({ container, onMove, enabled, handle, label })
// on each item: v-bind="reorder.item(index)"</code></pre>
  <table>
    <thead><tr><th>Token</th><th>Default</th><th></th></tr></thead>
    <tbody>
      <tr><td><code>--ik-reorder-radius</code></td><td>10px</td><td>The lifted item's and the slot's corner: set it to the item's.</td></tr>
      <tr><td><code>--ik-reorder-lift-background</code></td><td><code>--color-surface-raised</code></td><td>Under the lifted item.</td></tr>
      <tr><td><code>--ik-reorder-duration</code></td><td>180ms</td><td>The others sliding aside and the item settling.</td></tr>
    </tbody>
  </table>
  <Example title="Rows by a handle, tiles whole" description="Drag a row by its handle, or use its arrows; drag a tile anywhere on it. Press Escape mid-drag to put it back." :code="ReorderSource">
    <ReorderExample />
  </Example>
  <h2>SelectionBar</h2>
  <p>
    The bar while rows are picked, at the window's bottom: on a desktop one row as wide as what it
    holds (the count keeps the room of "9999 selected", so nothing moves), the actions borderless,
    <code>tone="danger"</code> red at rest after a rule, ✕ to leave selection; on a phone the actions
    in equal columns, icon over word.
  </p>
  <Example title="Selected things" description="Press Select, then pick one or 1234: the bar does not move." :code="SelectionBarSource">
    <SelectionBarExample />
  </Example>
</template>

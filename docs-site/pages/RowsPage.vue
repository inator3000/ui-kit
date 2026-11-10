<script setup lang="ts">
import Example from '../components/Example.vue'
import RowsBasic from '../examples/RowsBasic.vue'
import RowsBasicSource from '../examples/RowsBasic.vue?raw'
import RowsLinks from '../examples/RowsLinks.vue'
import RowsLinksSource from '../examples/RowsLinks.vue?raw'
import RowsByDay from '../examples/RowsByDay.vue'
import RowsByDaySource from '../examples/RowsByDay.vue?raw'
</script>

<template>
  <h1>Rows</h1>
  <p class="lead">
    A list inside a card: <code>CardRows</code> holds <code>Row</code>s edge to edge on the card's
    inset, with no line between them. A row is one button, or one link; its actions show on hover
    with a mouse and always on a touch screen.
  </p>
  <pre class="ex__code"><code>import { CardRows, DateGroupHeader, Row, RowTile } from '@inator/ui-kit/v2'</code></pre>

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
</template>

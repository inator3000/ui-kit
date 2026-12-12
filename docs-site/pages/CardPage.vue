<script setup lang="ts">
import Example from '../components/Example.vue'
import CardBasic from '../examples/CardBasic.vue'
import CardBasicSource from '../examples/CardBasic.vue?raw'
import CardActions from '../examples/CardActions.vue'
import CardActionsSource from '../examples/CardActions.vue?raw'
import CardHint from '../examples/CardHint.vue'
import CardHintSource from '../examples/CardHint.vue?raw'
import CardAside from '../examples/CardAside.vue'
import CardAsideSource from '../examples/CardAside.vue?raw'
import CardStacked from '../examples/CardStacked.vue'
import CardStackedSource from '../examples/CardStacked.vue?raw'
import CardNoHeader from '../examples/CardNoHeader.vue'
import CardNoHeaderSource from '../examples/CardNoHeader.vue?raw'
import CardLongTitle from '../examples/CardLongTitle.vue'
import CardLongTitleSource from '../examples/CardLongTitle.vue?raw'
import CardHeaderStates from '../examples/CardHeaderStates.vue'
import CardHeaderStatesSource from '../examples/CardHeaderStates.vue?raw'
import CardPadding from '../examples/CardPadding.vue'
import CardPaddingSource from '../examples/CardPadding.vue?raw'
import SectionHeaderExample from '../examples/SectionHeaderExample.vue'
import SectionHeaderExampleSource from '../examples/SectionHeaderExample.vue?raw'
</script>

<template>
  <h1>Card</h1>
  <p class="lead">
    A surface, a header and content, each carrying its share of one vertical step. Compose what the
    card needs; an empty part costs nothing.
  </p>
  <pre class="ex__code"><code>import { Card, CardHeader, CardContent, SectionHeader } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>Card</code></td><td><code>as</code> (default <code>section</code>)</td><td>default</td><td>The surface: border, radius, background. Nothing else. It clips what it holds to its rounded frame without being a scroll container (<code>overflow: clip</code>), so a <code>position: sticky</code> child sticks to the page's scroll.</td></tr>
      <tr><td><code>CardHeader</code></td><td><code>title</code>, <code>hint</code>, <code>badge</code>, <code>description</code>, <code>aside</code></td><td><code>#icon</code>, <code>#title</code>, <code>#aside</code>, <code>#actions</code></td><td>The step above the title, half a step under the strip; the hint muted and monospace, the badge the same in a chip, the description one muted line under the title; the aside at the right end of the title's line, like the hint, under the title when the line cannot hold both; actions at the edge with their glyphs on the inset.</td></tr>
      <tr><td><code>CardContent</code></td><td><code>padding</code>: <code>step</code> (default), <code>even</code>, <code>compact</code></td><td>default</td><td>Content on the inset: half a step under a header (the strip's half makes the step), the full step when first, the step below. Two in a row share one step. For a content that is the whole card: <code>even</code> puts the inset on all four sides (a form alone in its card), <code>compact</code> 10px above and below and 14px at the sides, 8px and 10px up to 560px (one row of controls: a search, a <code>FilterToolbar</code>).</td></tr>
      <tr><td><code>SectionHeader</code></td><td><code>title</code>, <code>hint</code>, <code>size</code> (<code>sm</code> 15px · <code>md</code> 16px · <code>lg</code> 22px)</td><td><code>#title</code>, <code>#actions</code></td><td>Not a part of a card: the heading of the cards that follow it, on the page. No inset, no padding, no line; the hint beside the title on its baseline (under it up to 420px), the actions at the right end, centred on the line.</td></tr>
    </tbody>
  </table>

  <h2>Tokens</h2>
  <table>
    <thead><tr><th>Token</th><th>Default</th><th></th></tr></thead>
    <tbody>
      <tr><td><code>--ik-card-step</code></td><td>16px</td><td>The vertical step; the parts and a list's rows split it in halves (8px).</td></tr>
      <tr><td><code>--ik-card-inset</code></td><td>20px · 16px ≤767px</td><td>The horizontal inset.</td></tr>
      <tr><td><code>--ik-card-radius</code></td><td>14px</td><td></td></tr>
      <tr><td><code>--ik-card-action-overhang</code></td><td>6px</td><td>An icon button's chrome beyond its glyph; the actions shift right by it.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Key/value content" description="A header and one content. The title, the labels and the values' right edge all sit on the inset." :code="CardBasicSource">
    <CardBasic />
  </Example>
  <Example title="Header actions" description="The root's CardAction in #actions: its glyph lands on the inset, its 28px button reaches into it." :code="CardActionsSource">
    <CardActions />
  </Example>
  <Example title="Hint" description="A count, a total or a range beside the title, muted and monospace." :code="CardHintSource">
    <CardHint />
  </Example>
  <Example title="Aside" description="A summary at the right end of the title's line: on the title's baseline, its right edge on the inset, muted and monospace like the hint; before the actions, which keep their place. When the line cannot hold both it goes onto its own line under the title, from the inset, every word kept — narrow the window to see it." :code="CardAsideSource">
    <CardAside />
  </Example>
  <Example title="Two contents" description="Contents stack with one step between them." :code="CardStackedSource">
    <CardStacked />
  </Example>
  <Example title="No header" description="No title, no header: the content starts the step down." :code="CardNoHeaderSource">
    <CardNoHeader />
  </Example>
  <Example title="Long title" description="Cut with an ellipsis; hint and actions stay put." :code="CardLongTitleSource">
    <CardLongTitle />
  </Example>
  <Example title="A search card, a form card" description="One content, the whole card: padding=&quot;compact&quot; around a row of controls, padding=&quot;even&quot; around a form." :code="CardPaddingSource">
    <CardPadding />
  </Example>
  <Example title="A heading between cards" description="SectionHeader over a group of cards: the title, a hint and the actions, nothing around them." :code="SectionHeaderExampleSource">
    <SectionHeaderExample />
  </Example>
  <Example title="Header states" description="An icon before the title and a badge beside it; a description under the title." :code="CardHeaderStatesSource">
    <CardHeaderStates />
  </Example>
</template>

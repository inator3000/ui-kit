<script setup lang="ts">
import Example from '../components/Example.vue'
import CardActionExample from '../examples/CardActionExample.vue'
import CardActionSource from '../examples/CardActionExample.vue?raw'
import CardEmptyExample from '../examples/CardEmptyExample.vue'
import CardEmptySource from '../examples/CardEmptyExample.vue?raw'
</script>

<template>
  <h1>CardAction and CardEmpty</h1>
  <p class="lead">
    The two things a card does besides show: an action in its header or on a row, and the one
    row an empty card offers to fill it.
  </p>
  <pre class="ex__code"><code>import { CardAction, CardEmpty } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>CardAction</code></td><td><code>label</code>, <code>disabled</code>, <code>to</code></td><td>default (the icon)</td><td>A round 28px button with no chrome at rest around a 14px glyph (a quiet round icon-only <code>Button</code> holding a 14px pencil, as in a page header), or with <code>to</code> a link to that route with the same look (a new tab on a middle click, a URL to copy); <code>click</code> comes either way. <code>label</code> names it for a screen reader and is its tooltip with a mouse. In a <code>CardHeader</code> the glyph sits on the inset.</td></tr>
      <tr><td><code>CardEmpty</code></td><td><code>disabled</code>, <code>interactive</code></td><td>default (the words)</td><td>One quiet row that adds what the card is for: the plus in the brand colour, the words muted, the whole row the button. With <code>interactive</code> false the row only says what is not there: the same words on the same line, no plus, no button. The step under it when it is the card's last child, a <code>&lt;dialog&gt;</code> after it (a <code>Modal</code> declared in the card) or another element that renders nothing passed over.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="CardAction" description="Edit, add, more, and a disabled delete." :code="CardActionSource">
    <CardActionExample />
  </Example>
  <Example title="CardEmpty" description="The same row in every empty card: with a header and an action, with a header alone, with no header." :code="CardEmptySource">
    <CardEmptyExample />
  </Example>
</template>

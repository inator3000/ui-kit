<script setup lang="ts">
import Example from '../components/Example.vue'
import FormSectionExample from '../examples/FormSectionExample.vue'
import FormSectionExampleSource from '../examples/FormSectionExample.vue?raw'
import PickerExample from '../examples/PickerExample.vue'
import PickerExampleSource from '../examples/PickerExample.vue?raw'
import PickerPartsExample from '../examples/PickerPartsExample.vue'
import PickerPartsExampleSource from '../examples/PickerPartsExample.vue?raw'
</script>

<template>
  <h1>FormSection, pickers</h1>
  <p class="lead">
    A long form in sections, each a card with a band for its title and an × that takes it off
    (folding it to a line with Undo); and a picker's parts: a <code>SearchInput</code>, groups of
    rows to choose from in a frame (<code>ListSection</code>), a <code>Row</code> with
    <code>selected</code>, a <code>Loading</code> line. A picker dialog is a
    <code>Modal tall</code> holding them.
  </p>
  <pre class="ex__code"><code>import { FormSection, SearchInput, ListSection, Loading, Row } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>FormSection</code></td><td><code>title</code>, <code>removed</code>, <code>cleared</code>, <code>fixed</code>, <code>lit</code>, <code>name</code></td><td>default, <code>#actions</code></td><td>A 45px band (title on the 20px inset, actions and the × at the right), the body 14px under it and 20px in. Emits <code>remove</code> and <code>undo</code>; folded, a strip as tall as the band with Undo. Focus moves to the control taking the pressed one's place (only when the pressed one held it: a reset from the form leaves focus alone). <code>lit</code> outlines it; <code>name</code> is its <code>data-section</code>.</td></tr>
      <tr><td><code>SearchInput</code></td><td><code>placeholder</code>, <code>ariaLabel</code> ("Search"), <code>clearable</code>, <code>disabled</code></td><td>—</td><td>A <code>TextInput</code> of type search with a magnifier; what it filters is the application's.</td></tr>
      <tr><td><code>ListSection</code></td><td><code>title</code>, <code>count</code>, <code>note</code></td><td>default (rows), <code>#empty</code></td><td>A heading line, then rows in a frame (12px radius, text 14px in); the <code>#empty</code> line when the caller passes it (the caller decides when there are none, with <code>v-if</code>).</td></tr>
      <tr><td><code>Row</code> <code>selected</code></td><td><code>selected</code> true · false</td><td></td><td>A row of a list to pick from: a ring at its end, a brand check when chosen; <code>aria-pressed</code> on the button, <code>aria-current</code> on a link (<code>to</code>); a row that only shows (<code>interactive</code> false) draws nothing for it.</td></tr>
      <tr><td><code>Loading</code></td><td><code>label</code>, <code>compact</code></td><td>default</td><td>A spinner and a word, a status; 64px tall, 40 compact.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Sections of a form" description="The × folds Details; Undo unfolds it. Light outlines it as a pencil would." :code="FormSectionExampleSource" width="full">
    <FormSectionExample />
  </Example>
  <Example title="A picker's parts" description="SearchInput, a ListSection with the chosen row ringed, one with its #empty line, and both Loading lines." :code="PickerPartsExampleSource">
    <PickerPartsExample />
  </Example>
  <Example title="A picker" description="A search over two groups in a tall dialog; pick a row and Install takes it." :code="PickerExampleSource" width="full">
    <PickerExample />
  </Example>
</template>

<script setup lang="ts">
import Example from '../components/Example.vue'
import Buttons from '../examples/Buttons.vue'
import ButtonsSource from '../examples/Buttons.vue?raw'
</script>

<template>
  <h1>Button, Field, FormStack, FormGrid</h1>
  <p class="lead">
    The pieces a form is laid out with. The controls themselves (text, number, date, select,
    toggle) are the next step of v2; until then a field holds a native or a naive control.
  </p>
  <pre class="ex__code"><code>import { Button, Field, FormStack, FormGrid } from '@inator/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>Button</code></td><td><code>variant</code> primary · soft · quiet, <code>tone</code> neutral · danger, <code>size</code> small · medium · large, <code>loading</code>, <code>disabled</code>, <code>type</code>, <code>to</code>, <code>iconOnly</code>, <code>ariaLabel</code></td><td>default, <code>#icon</code></td><td>28, 32 or 36px tall. One primary per surface. <code>loading</code> puts a spinner where the icon goes and makes it inert. With <code>to</code> a link that looks like a button.</td></tr>
      <tr><td><code>Field</code></td><td><code>label</code>, <code>optional</code>, <code>hint</code>, <code>error</code>, <code>group</code></td><td>default</td><td>The caption 6px over the control, the error 6px under it (<code>role="alert"</code>). A <code>&lt;label&gt;</code>; <code>group</code> a fieldset for several controls. Attributes (<code>data-focus</code>) land on it.</td></tr>
      <tr><td><code>FormStack</code></td><td><code>gap</code> (14), <code>as</code></td><td>default</td><td>Fields one under another.</td></tr>
      <tr><td><code>FormGrid</code></td><td><code>columns</code> (2)</td><td>default</td><td>Fields side by side, 12px apart; one column at ≤480px.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Buttons" description="Looks, tones and sizes." :code="ButtonsSource" width="full">
    <Buttons />
  </Example>
  <p>A field, a stack and a grid are on the <a href="#modal">Modal</a> page's form.</p>
</template>

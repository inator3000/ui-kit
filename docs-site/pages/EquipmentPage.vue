<script setup lang="ts">
import Example from '../components/Example.vue'
import EquipmentExample from '../examples/EquipmentExample.vue'
import EquipmentSource from '../examples/EquipmentExample.vue?raw'
</script>

<template>
  <h1>Equipment</h1>
  <p class="lead">
    An application's Equipment page: devices reached through installed providers, with live state, an
    add/configure wizard rendered from each provider's settings form, connection tests and diagnostics. The
    browser half of the backend kit's <code>equipment</code> module. Wiring and behaviour: <code>docs/equipment.md</code>.
  </p>
  <pre class="ex__code"><code>import { createEquipmentClient } from '@inator/ui-kit/api'
import { EquipmentPage } from '@inator/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Part</th><th>Takes</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>EquipmentPage</code></td><td><code>client</code>, <code>appName</code>, <code>note</code>, <code>meta</code></td><td>The whole page body: cards or the empty state, Add equipment, the wizard, diagnostics and delete.</td></tr>
      <tr><td><code>EquipmentWizard</code></td><td><code>providers</code>, <code>equipment</code>, <code>create</code>, <code>update</code>, <code>testDraft</code></td><td>Choose a provider, fill its form, test before saving. A stored secret is never shown again and kept unless retyped.</td></tr>
      <tr><td><code>EquipmentDiagnosticsModal</code></td><td><code>equipment</code>, <code>client</code></td><td>State, freshness, metrics and the event feed following the diagnostics stream.</td></tr>
      <tr><td><code>createEquipmentClient</code></td><td><code>api</code>, <code>basePath</code> (<code>/equipment</code>)</td><td>The routes and both event streams of the backend kit.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Equipment page" description="On an in-memory client: add a coffee machine, configure it, test it, open its diagnostics." :code="EquipmentSource">
    <EquipmentExample />
  </Example>
</template>

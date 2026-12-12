<script setup lang="ts">
import Example from '../components/Example.vue'
import EquipmentExample from '../examples/EquipmentExample.vue'
import EquipmentSource from '../examples/EquipmentExample.vue?raw'
import EquipmentDeviceExample from '../examples/EquipmentDeviceExample.vue'
import EquipmentDeviceSource from '../examples/EquipmentDeviceExample.vue?raw'
import EquipmentCardsExample from '../examples/EquipmentCardsExample.vue'
import EquipmentCardsSource from '../examples/EquipmentCardsExample.vue?raw'
import EquipmentStatusExample from '../examples/EquipmentStatusExample.vue'
import EquipmentStatusSource from '../examples/EquipmentStatusExample.vue?raw'
import EquipmentEmptyStateExample from '../examples/EquipmentEmptyStateExample.vue'
import EquipmentEmptyStateSource from '../examples/EquipmentEmptyStateExample.vue?raw'
import EquipmentConfigFormExample from '../examples/EquipmentConfigFormExample.vue'
import EquipmentConfigFormSource from '../examples/EquipmentConfigFormExample.vue?raw'
import EquipmentWizardExample from '../examples/EquipmentWizardExample.vue'
import EquipmentWizardSource from '../examples/EquipmentWizardExample.vue?raw'
import EquipmentDiagnosticsExample from '../examples/EquipmentDiagnosticsExample.vue'
import EquipmentDiagnosticsSource from '../examples/EquipmentDiagnosticsExample.vue?raw'
import DemoSource from '../examples/equipmentDemo.ts?raw'

// The in-memory client the examples share is shown under the first
// example's source, so the Code tab stands on its own.
const withDemo = (source: string) => `${source.trim()}\n\n// equipmentDemo.ts\n${DemoSource.trim()}`
</script>

<template>
  <h1>Equipment</h1>
  <p class="lead">
    An application's Equipment page: devices reached through installed providers, with live state, an
    add/configure wizard rendered from each provider's settings form, connection tests and diagnostics. The
    browser half of the backend kit's <code>equipment</code> module. Wiring and behaviour: <code>docs/equipment.md</code>.
  </p>
  <pre class="ex__code"><code>import { createEquipmentClient } from '@inator3000/ui-kit/api'
import { EquipmentPage } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <p>
    What each part takes, in short; the full props, events and slots of every one are in
    <code>docs/equipment.md</code>.
  </p>
  <table>
    <thead><tr><th>Part</th><th>Takes</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>EquipmentPage</code></td><td><code>client</code>, <code>appName</code>, <code>note</code>, <code>meta</code>, <code>showAdd</code>, <code>hasDiagnostics</code></td><td>The whole page body: cards or the empty state, Add equipment, the wizard, diagnostics and delete. Exposes <code>openWizard()</code>.</td></tr>
      <tr><td><code>EquipmentCards</code></td><td><code>equipment</code>, <code>testing</code>, <code>meta</code>, <code>hasDiagnostics</code></td><td>A card per device: icon, name, meta line, the state chip; capabilities and the four actions (<code>diagnostics</code>, <code>test</code>, <code>configure</code>, <code>remove</code> events); notes and the state's detail under them.</td></tr>
      <tr><td><code>EquipmentStatus</code></td><td><code>state</code></td><td>The state as a chip: the provider's word, coloured by health; "· stale" in amber past the freshness window.</td></tr>
      <tr><td><code>EquipmentEmptyState</code></td><td><code>eyebrow</code>, <code>title</code>, <code>text</code>, <code>kinds</code>, <code>addLabel</code>, <code>disabled</code></td><td>The page with nothing yet: the glyph beside (or above, in a box under 560px) the words, the kinds that can be added, the one Add button (<code>add</code> event). Takes its parent's width: a block or a stretched parent.</td></tr>
      <tr><td><code>EquipmentWizard</code></td><td><code>providers</code>, <code>equipment</code>, <code>create</code>, <code>update</code>, <code>testDraft</code></td><td>Choose a provider, fill its form, test before saving. A stored secret is never shown again and kept unless retyped.</td></tr>
      <tr><td><code>EquipmentConfigForm</code></td><td><code>fields</code>, <code>storedSecrets</code>, <code>errors</code>, <code>v-model:values</code>, <code>v-model:clear-secrets</code></td><td>A provider's settings as controls by field type, inside the caller's <code>FormStack</code>; the wizard's form, usable on its own.</td></tr>
      <tr><td><code>EquipmentDiagnosticsModal</code></td><td><code>equipment</code>, <code>client</code></td><td>State, freshness, metrics and the event feed following the diagnostics stream.</td></tr>
      <tr><td><code>createEquipmentClient</code></td><td><code>api</code>, <code>basePath</code> (<code>/equipment</code>)</td><td>The routes and both event streams of the backend kit.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Equipment page, empty" description="On an in-memory client: add a coffee machine, configure it, test it, open its diagnostics." :code="withDemo(EquipmentSource)" width="full">
    <EquipmentExample />
  </Example>
  <Example title="Equipment page with devices" description="One online, one stale, one offline with the reason; every card action works: diagnostics, test (a toast), configure, delete." :code="EquipmentDeviceSource" width="full">
    <EquipmentDeviceExample />
  </Example>
  <Example title="EquipmentCards" description="The cards alone; each action writes a line, Test spins while `testing` says so." :code="EquipmentCardsSource" width="full">
    <EquipmentCardsExample />
  </Example>
  <Example title="EquipmentStatus" description="Every health, the provider's own word, and a stale one." :code="EquipmentStatusSource">
    <EquipmentStatusExample />
  </Example>
  <Example title="EquipmentEmptyState" description="The glyph beside the words at a page's width." :code="EquipmentEmptyStateSource" width="full">
    <EquipmentEmptyStateExample />
  </Example>
  <Example title="EquipmentEmptyState in a side column" description="The same at 340px: the glyph above the words, nothing cut off." :code="EquipmentEmptyStateSource">
    <EquipmentEmptyStateExample />
  </Example>
  <Example title="EquipmentConfigForm" description="A saved machine's settings from the manifest: two stored secrets (one removable), a refused address." :code="EquipmentConfigFormSource">
    <EquipmentConfigFormExample />
  </Example>
  <Example title="EquipmentWizard" description="Add chooses a provider first; Configure opens Eletta's form with its API key stored." :code="EquipmentWizardSource" width="full">
    <EquipmentWizardExample />
  </Example>
  <Example title="EquipmentDiagnosticsModal" description="A device's state, freshness, metrics and event feed; Test connection inside." :code="EquipmentDiagnosticsSource" width="full">
    <EquipmentDiagnosticsExample />
  </Example>
</template>

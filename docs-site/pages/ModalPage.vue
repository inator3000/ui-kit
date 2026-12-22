<script setup lang="ts">
import Example from '../components/Example.vue'
import ModalForm from '../examples/ModalForm.vue'
import ModalFormSource from '../examples/ModalForm.vue?raw'
import ModalRows from '../examples/ModalRows.vue'
import ModalRowsSource from '../examples/ModalRows.vue?raw'
import ConfirmDelete from '../examples/ConfirmDelete.vue'
import ConfirmDeleteSource from '../examples/ConfirmDelete.vue?raw'
import DiscardGuardExample from '../examples/DiscardGuardExample.vue'
import DiscardGuardSource from '../examples/DiscardGuardExample.vue?raw'
</script>

<template>
  <h1>Modal</h1>
  <p class="lead">
    A dialog on the browser's top layer: a native <code>&lt;dialog&gt;</code>, so the page
    behind it is inert and focus stays inside without a trap of the kit's own. A centred card
    on a desktop, a bottom sheet on a phone (swipe down to close, kept above the keyboard).
    Every way out goes through one rule: never while <code>busy</code>, and with
    <code>dirty</code> only once "Discard changes?" is answered. A file input's picker dismissed
    inside it is no way out: its <code>cancel</code> bubbles up to the dialog, and only the
    dialog's own <code>cancel</code> (Escape) counts.
  </p>
  <p>
    The browser's Back, and Android's back gesture, go the same way: they close the top
    dialog (a <code>Modal</code>, a question, a sheet, the <code>PhotoViewer</code>), a
    changed form after its question, and the page stays. Nothing to set up under the
    application's router, and no history entry is added. A dialog the address opened
    (<code>?edit=1</code>, pushed) goes with its entry. <code>router.back()</code> from the
    application's own code is not stopped.
  </p>
  <pre class="ex__code"><code>import { Modal, ModalFooter, ConfirmDialog, ConfirmHost, useConfirmAction, useDiscardGuard } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>Modal</code></td><td><code>show</code> (v-model), <code>title</code>, <code>subtitle</code>, <code>size</code> narrow · compact · medium · default · wide, <code>closable</code>, <code>maskClosable</code>, <code>closeOnEsc</code>, <code>busy</code>, <code>dirty</code>, <code>discardPrompt</code>, <code>warnOnUnload</code>, <code>mobileSheet</code>, <code>tall</code></td><td>default <code>{ requestClose }</code>, <code>#title</code>, <code>#subtitle</code>, <code>#footer { requestClose }</code></td><td>The header (title, subtitle, ×), a body that scrolls, a footer that does not. Focus goes to the body's first control (never the footer's Delete), back to the opener on close. Emits <code>after-enter</code>, <code>after-leave</code>; exposes <code>requestClose()</code>.</td></tr>
      <tr><td><code>ModalFooter</code></td><td>—</td><td>default, <code>#meta</code></td><td>The actions right-aligned, 36px tall; on a sheet stacked, 44px, the primary first.</td></tr>
      <tr><td><code>ConfirmDialog</code></td><td><code>show</code> (v-model), <code>title</code>, <code>content</code>, <code>confirmLabel</code>, <code>cancelLabel</code>, <code>tone</code> warning · danger, <code>mobileSheet</code></td><td>default (the content)</td><td>A question with two answers; emits <code>confirm</code> or <code>cancel</code> and closes. Focus starts on Cancel; an arrow key moves it to the other answer. Opens over a <code>Modal</code> too (its "Discard changes?" is one).</td></tr>
      <tr><td><code>useConfirmAction()</code></td><td><code>title</code>, <code>content</code>, <code>confirmLabel</code>, <code>cancelLabel</code>, <code>tone</code>, <code>mobileSheet</code></td><td>—</td><td>Returns the function that asks from code: a <code>ConfirmDialog</code> with those words, resolving <code>true</code> or <code>false</code> (Cancel, Escape, the ×, a click outside). No provider: the questions are the module's own, shown by a <code>ConfirmHost</code> one at a time.</td></tr>
      <tr><td><code>ConfirmHost</code></td><td>—</td><td>—</td><td>Where those questions show. <code>AppScaffold</code> renders one; an application on no scaffold mounts one at its root. Two on a page show each question once. With none mounted, the browser's <code>confirm()</code> asks.</td></tr>
      <tr><td><code>useDiscardGuard()</code></td><td><code>dirty</code>, <code>active</code>, <code>prompt</code>, <code>warnOnUnload</code>, <code>route</code></td><td>—</td><td>"Discard changes?" (or <code>prompt</code>'s words) before unsaved changes go: <code>confirmDiscard()</code> for a Cancel, <code>route: true</code> for the router leaving the page or moving it to another path (not a query), the browser's own warning on a reload. Asks through <code>useConfirmAction</code>. Not for a <code>Modal</code>: its <code>dirty</code> asks.</td></tr>
    </tbody>
  </table>

  <h2>Geometry</h2>
  <table>
    <thead><tr><th>Token</th><th>Default</th><th></th></tr></thead>
    <tbody>
      <tr><td><code>--ik-modal-inset</code></td><td>22px · 18px on the sheet · 16px at ≤640px</td><td>The side padding of the header, the body and the footer. A <code>CardRows</code> in the body runs edge to edge by it.</td></tr>
      <tr><td><code>--ik-modal-width</code></td><td>760px · by <code>size</code></td><td>480 · 560 · 680 · 760 · 980, less than the screen by 28px.</td></tr>
      <tr><td><code>--ik-modal-radius</code></td><td>14px · 18px on the sheet's top</td><td></td></tr>
      <tr><td><code>--ik-modal-scrim</code></td><td>rgba(0,0,0,.55) · .62 and blurred behind a sheet</td><td></td></tr>
    </tbody>
  </table>
  <p>
    The title 18px from the top; 8px under the header; the body 10px under it and 20px above
    the edge (22 above a footer); the footer 16px over its actions and 20px under them, a line
    above it. Everything outside the dialog is inert while it is open: a popover that renders
    itself at the end of <code>&lt;body&gt;</code> (naive's select menu, date picker) cannot be
    used inside. v2 controls draw theirs inside the dialog.
  </p>

  <h2>Examples</h2>
  <Example title="A form" description="Type something, then press Escape: it asks. Save: busy, nothing closes it." :code="ModalFormSource" width="full">
    <ModalForm />
  </Example>
  <Example title="A picker" description="Rows on the dialog's inset, edge to edge; tall keeps the height while a list changes." :code="ModalRowsSource" width="full">
    <ModalRows />
  </Example>
  <Example title="A question" description="ConfirmDialog on its own: Cancel is focused, → or ← moves to the other answer, the danger button is red." :code="ConfirmDeleteSource" width="full">
    <ConfirmDelete />
  </Example>
  <Example title="Asked from code" description="Change the name, then Cancel: useDiscardGuard asks before the edit is thrown away. Delete asks with useConfirmAction. Both through the ConfirmHost, no provider." :code="DiscardGuardSource" width="full">
    <DiscardGuardExample />
  </Example>
</template>

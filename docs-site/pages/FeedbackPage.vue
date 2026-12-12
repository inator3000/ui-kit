<script setup lang="ts">
import Example from '../components/Example.vue'
import ToastExample from '../examples/ToastExample.vue'
import ToastSource from '../examples/ToastExample.vue?raw'
import ProgressExample from '../examples/ProgressExample.vue'
import ProgressSource from '../examples/ProgressExample.vue?raw'
import IconExample from '../examples/IconExample.vue'
import IconSource from '../examples/IconExample.vue?raw'
</script>

<template>
  <h1>Toast, Progress, Icon</h1>
  <p class="lead">
    What a page says beside its content: a word after an action, how far a job is, and a glyph in
    the text. The three naive pieces an application still reached for once its forms and dialogs
    were on v2 (<code>useMessage</code>, <code>n-progress</code>, <code>n-icon</code>).
  </p>
  <pre class="ex__code"><code>import { Icon, Progress, Toaster, useToast } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>Toaster</code></td><td><code>dismissLabel</code></td><td>—</td><td>Where the toasts stand: a centred column at the top of the viewport, each 44px tall on a 10px radius in the list panel's look, a 3px bar in the tone's colour at its start, an × at its end. A manual popover on the top layer, re-shown as each toast arrives; while a <code>Modal</code> is open it renders inside the top open dialog, so it stands over it and is not inert. <code>AppScaffold</code> renders one on both its branches; an application on no scaffold mounts one at its root, outside any branch that hides its public pages. Two on a page draw one column: the first set up, the next taking over when it goes. An application's <code>Toaster</code> inside <code>AppScaffold</code>'s slot or after it is set up after the scaffold's, so its props have no effect there; the ×'s name is the scaffold's <code>toast-dismiss-label</code>. One placed before <code>&lt;AppScaffold&gt;</code> would draw instead.</td></tr>
      <tr><td><code>useToast()</code></td><td colspan="2"><code>success</code> · <code>info</code> · <code>warning</code> · <code>error</code> <code>(text, { duration? })</code>, <code>show(tone, text, options)</code>, <code>dismiss(id)</code></td><td>Adds a toast; returns a handle with <code>dismiss()</code>. A success or an info is a <code>status</code> and stands 4s; a warning is an <code>alert</code> for 6s, an error for 8s; <code>duration: 0</code> stands until dismissed; a timed toast stands while focus is inside it (its × reached with Tab) and runs its full duration again once focus leaves. No provider: the queue is the module's own, so a toast raised before the <code>Toaster</code> mounts shows once it does.</td></tr>
      <tr><td><code>Progress</code></td><td><code>value</code>, <code>max</code> (100), <code>height</code> (8), <code>active</code>, <code>label</code></td><td>—</td><td>A rail with the done part in the brand colour, <code>value</code> of <code>max</code>, clamped. <code>value</code> null is a job of unknown length: a band slides along. <code>active</code> runs a sheen over the done part. A <code>progressbar</code> with <code>aria-valuenow</code>; <code>label</code> names it when nothing beside it does.</td></tr>
      <tr><td><code>Icon</code></td><td><code>size</code>, <code>label</code></td><td>default (the <code>&lt;svg&gt;</code>)</td><td>An inline box of 1em (or <code>size</code> px) around the glyph, in the current colour, on the baseline. Hidden from a screen reader unless it has a <code>label</code>, which makes it an image with that name.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Toast" description="Each tone, and one that stays. The example mounts its own Toaster; an application mounts one, at its root." :code="ToastSource">
    <ToastExample />
  </Example>
  <Example title="Progress" description="A job ticking along with the sheen, a fixed value at 4px, and a job of unknown length." :code="ProgressSource" width="narrow">
    <ProgressExample />
  </Example>
  <Example title="Icon" description="In a path at 12px, beside a name at 16px (one named, one not), at the text's size, and inside a Button." :code="IconSource">
    <IconExample />
  </Example>
</template>

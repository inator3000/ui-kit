<script setup lang="ts">
import Example from '../components/Example.vue'
import InlineNoticeExample from '../examples/InlineNoticeExample.vue'
import InlineNoticeSource from '../examples/InlineNoticeExample.vue?raw'
import RecordChangedExample from '../examples/RecordChangedExample.vue'
import RecordChangedSource from '../examples/RecordChangedExample.vue?raw'
import ToneChipExample from '../examples/ToneChipExample.vue'
import ToneChipSource from '../examples/ToneChipExample.vue?raw'
import EmptyStateExample from '../examples/EmptyStateExample.vue'
import EmptyStateSource from '../examples/EmptyStateExample.vue?raw'
</script>

<template>
  <h1>InlineNotice, ToneChip, EmptyState</h1>
  <p class="lead">
    What a page says about its content, in the flow: a notice where the words belong (a failed save
    under its form, a warning above the rows it is about), a word in a pill beside a name, and the
    state of a page with nothing on it yet. The three root components every application still
    imported once its cards, rows and forms were on v2.
  </p>
  <pre class="ex__code"><code>import { EmptyState, InlineNotice, RecordChangedNotice, recordChange, SessionEndedNotice, ToneChip } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>InlineNotice</code></td><td><code>tone</code> info · success · warning · error, <code>title</code>, <code>message</code>, <code>role</code></td><td>default (the words), <code>#icon</code>, <code>#actions</code></td><td>A tinted strip in the tone's colour (a 1px frame at 32%, a fill at 7%), the words in the text colour at 13px on an 18px line, 8px above and below and 12px in: one line is 36px tall, a control's height, so one in a form stack lines up with the inputs. <code>title</code> is a bold line above the words; <code>#icon</code> a 16px glyph on the first line; <code>#actions</code> (a small <code>Button</code>) stands at the right end beside the words and drops under them, still at the right, where there is no room. The browser announces it: a <code>status</code> for an info or a success, an <code>alert</code> for a warning or an error, as a toast of the same tone; <code>role</code> overrides it.</td></tr>
      <tr><td><code>RecordChangedNotice</code></td><td><code>change</code> (<code>recordChange(error)</code>, null draws nothing), <code>loading</code>, <code>reloadLabel</code></td><td>default <code>{ change }</code></td><td>A save refused because someone else changed the record (backend-kit's 409 <code>record_changed</code>): who and when, that what was typed is still in the form, and "Load the newer version", which emits <code>reload</code>.</td></tr>
      <tr><td><code>SessionEndedNotice</code></td><td><code>active</code> (the form is changed), <code>message</code>, <code>restoredMessage</code>, <code>signInLabel</code></td><td>—</td><td>Says in a changed form that the session ended, with a sign-in in another tab, and later that Save works again. The page is not sent to sign-in while it is <code>active</code>. A <code>Modal</code> with <code>dirty</code> has its own; a full-page editor puts one beside its Save.</td></tr>
      <tr><td><code>ToneChip</code></td><td><code>tone</code> neutral · brand · info · success · warning · danger, <code>dot</code>, <code>compact</code>, <code>color</code></td><td>default (the word), <code>#leading</code></td><td>A word in a pill: the kit's monospace at 11px, bold, in the tone's colour on a tint of it, 24px tall and 9px in from each end; <code>compact</code> 20px at 10px type, the size for a row's trailing end. Never wraps: cut with an ellipsis where its box ends. <code>dot</code> is a 6px dot before the word (a state's light), <code>#leading</code> a 12px glyph in its place, <code>color</code> a colour of the chip's own (a class's). A label, not a control: a <code>&lt;span&gt;</code> that Tab does not stop on; a chip that does something is a small <code>Button</code>.</td></tr>
      <tr><td><code>EmptyState</code></td><td><code>title</code>, <code>description</code>, <code>compact</code></td><td>default (more under the description), <code>#icon</code>, <code>#actions</code></td><td>A page with nothing on it yet, or one that cannot show what was asked for, filling a <code>Card</code>: everything centred on the card's middle, two card steps (32px) above and below, 150px tall at the least; the <code>#icon</code> (36px, brand colour) above the title (15px bold), the description (13px muted, no wider than 48ch) 6px under it, the actions (one primary <code>Button</code>, at most one more beside it) 14px under that. The card is its frame: no dashed box of its own, as the root drew inside <code>PageCard</code>. <code>compact</code> (88px) is a list filtered to nothing. Not the per-row <code>CardEmpty</code>, which is one line in a card that has a header and will have rows.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="InlineNotice" description="The four tones; one with an action beside the words; one with a title and a glyph. Narrow the window and the action drops under the words." :code="InlineNoticeSource" width="full">
    <InlineNoticeExample />
  </Example>
  <Example title="RecordChangedNotice" description="Press Save: the record was changed meanwhile. What was typed stays until the newer version is asked for." :code="RecordChangedSource">
    <RecordChangedExample />
  </Example>
  <Example title="ToneChip" description="The six tones with the dot; compact ones with a glyph and one in a colour of its own; at a row's trailing end, where most of them live." :code="ToneChipSource">
    <ToneChipExample />
  </Example>
  <Example title="EmptyState" description="A page's one card with nothing yet, the same with an icon and two ways out, a page that cannot show what was asked for, and a list filtered to nothing." :code="EmptyStateSource">
    <EmptyStateExample />
  </Example>
</template>

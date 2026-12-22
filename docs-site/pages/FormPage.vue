<script setup lang="ts">
import Example from '../components/Example.vue'
import RecordSearchExample from '../examples/RecordSearchExample.vue'
import RecordSearchSource from '../examples/RecordSearchExample.vue?raw'
import Buttons from '../examples/Buttons.vue'
import ButtonsSource from '../examples/Buttons.vue?raw'
import InputsBasic from '../examples/InputsBasic.vue'
import InputsBasicSource from '../examples/InputsBasic.vue?raw'
import ComboBoxExample from '../examples/ComboBoxExample.vue'
import ComboBoxExampleSource from '../examples/ComboBoxExample.vue?raw'
import FloatingFieldExample from '../examples/FloatingFieldExample.vue'
import FloatingFieldExampleSource from '../examples/FloatingFieldExample.vue?raw'
</script>

<template>
  <h1>Forms: controls, Field, Button</h1>
  <p class="lead">
    Every control is a native element in the kit's one look: 36px tall, a 9px radius, a faint
    fill with a 1px boundary that lights on focus and turns red in an invalid <code>Field</code>.
    Nothing changes under a resting pointer. A select and a date open the browser's own list and
    picker, which work inside a <code>Modal</code> and as the system's on a phone; on a desktop
    where the browser hands the list over (Chromium), the select's list is the kit's.
  </p>
  <pre class="ex__code"><code>import { TextInput, TextArea, NumberInput, DateInput, Select, Toggle, ToggleField, Checkbox, RadioGroup, Radio, SegmentedPicker, Field, FormStack, FormGrid, Button } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Controls</h2>
  <table>
    <thead><tr><th>Component</th><th>Model</th><th>Props</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>TextInput</code></td><td><code>string</code></td><td><code>type</code>, <code>placeholder</code>, <code>maxlength</code>, <code>inputmode</code>, <code>clearable</code>, <code>mono</code>, <code>disabled</code>, <code>readonly</code>; <code>#prefix</code>, <code>#suffix</code></td><td>A line of text. Other attributes (<code>aria-label</code>, <code>name</code>) land on the input. Exposes <code>focus()</code>.</td></tr>
      <tr><td><code>TextArea</code></td><td><code>string</code></td><td><code>minRows</code> (3), <code>maxRows</code> (8), <code>placeholder</code>, <code>maxlength</code></td><td>Grows with its lines between the bounds, then scrolls.</td></tr>
      <tr><td><code>NumberInput</code></td><td><code>number | null</code></td><td><code>min</code>, <code>max</code>, <code>step</code>, <code>precision</code>, <code>prefix</code>, <code>suffix</code>, <code>stepper</code>, <code>placeholder</code></td><td>Reads what is typed (a comma for the point, spaces); <code>null</code> while empty; settles to the bounds and precision when the field is left. Arrows step; <code>stepper</code> adds − and +.</td></tr>
      <tr><td><code>DateInput</code></td><td><code>'yyyy-MM-dd' | null</code></td><td><code>min</code>, <code>max</code>, <code>placeholder</code>, <code>clearable</code></td><td>The browser's date input: the system picker on a phone, the browser's calendar on a desktop.</td></tr>
      <tr><td><code>Select</code></td><td><code>T | null</code></td><td><code>options</code> <code>{ value, label, disabled?, group? }</code>, <code>placeholder</code>, <code>clearable</code></td><td>The browser's <code>&lt;select&gt;</code>; a value keeps its type. For a list to search or several choices: <code>ComboBox</code>.</td></tr>
      <tr><td><code>ComboBox</code></td><td><code>T | null</code>, or <code>T[]</code> with <code>multiple</code></td><td><code>options</code>, <code>multiple</code>, <code>filterable</code> (true), <code>creatable</code>, <code>placeholder</code>, <code>clearable</code>, <code>loading</code>, <code>emptyText</code>, <code>createText</code>, <code>maxRows</code> (7), <code>wrapChips</code>, <code>moreText</code></td><td>A list one types into: filtered by label, arrows and Enter, Escape closes; it opens on a press, typing, ArrowDown or ArrowUp, not on focus; several as chips with an × (Backspace removes the last), on one line with "+N" for those that do not fit (<code>wrapChips</code> lets them wrap and the control grow); <code>creatable</code> adds what was typed (tags; emits <code>create</code>; a created value is the typed string). The list is a popover on the top layer, so it opens inside a <code>Modal</code> and is never clipped. Emits <code>search</code> with what was typed; with <code>:filterable="false"</code> the list is <code>options</code> as given, so a server-side search can match on anything.</td></tr>
      <tr><td><code>Toggle</code></td><td><code>boolean</code></td><td><code>disabled</code></td><td>A 40×22 switch (<code>role="switch"</code>); name it with <code>aria-label</code> or put it in a <code>ToggleField</code>.</td></tr>
      <tr><td><code>ToggleField</code></td><td><code>boolean</code></td><td><code>label</code>, <code>description</code> or <code>onDescription</code> / <code>offDescription</code></td><td>The switch with its name and a note on a faint surface; a per-state note starts with "On: " / "Off: ".</td></tr>
      <tr><td><code>Checkbox</code></td><td><code>boolean</code></td><td><code>indeterminate</code>, <code>description</code>, <code>disabled</code>; default slot: the label</td><td>A 16px box, the brand colour when checked.</td></tr>
      <tr><td><code>RadioGroup</code> + <code>Radio</code></td><td><code>T</code></td><td>group: <code>direction</code> column · row, <code>disabled</code>; radio: <code>value</code>, <code>description</code></td><td>One choice, each option a line; the value typed as given.</td></tr>
      <tr><td><code>SegmentedPicker</code></td><td><code>T</code></td><td><code>options</code> <code>{ value, label, tone?, icon?, count?, disabled? }</code>, <code>size</code>, <code>fit</code> equal · content, <code>countDigits</code>, <code>iconOnly</code> boolean · 'phone', <code>columns</code>, <code>phoneColumns</code>, <code>ariaLabel</code></td><td>A few choices, all shown; arrows move the choice. <code>iconOnly</code>: a segment with an icon is the icon alone on a 36px square, named and titled by its label (<code>'phone'</code>: up to 767px). <code>columns</code>: segments to a row, the rest on more rows (one row of all by default); <code>phoneColumns</code> the same up to 767px only. The thumb raises the chosen segment on its row.</td></tr>
    </tbody>
  </table>

  <h2>Layout</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>Field</code></td><td><code>label</code>, <code>optional</code>, <code>hint</code>, <code>error</code>, <code>group</code>, <code>floating</code></td><td>default</td><td>The caption 6px over the control, the error 6px under it (<code>role="alert"</code>); an error colours the control's boundary. A <code>&lt;label&gt;</code>; <code>group</code> a fieldset for several controls. <code>floating</code> (around a <code>TextInput</code>; the auth forms): the caption inside a 46px box until the input has the focus or a value, then small capitals at its top edge; the input's placeholder only then; the error 5px under the box. The caption names the input either way. Attributes (<code>data-focus</code>) land on it.</td></tr>
      <tr><td><code>FormStack</code></td><td><code>gap</code> (14), <code>as</code></td><td>default</td><td>Fields one under another.</td></tr>
      <tr><td><code>FormGrid</code></td><td><code>columns</code> (2)</td><td>default</td><td>Fields side by side, 12px apart; one column at ≤480px.</td></tr>
      <tr><td><code>Button</code></td><td><code>variant</code> primary · soft · quiet, <code>tone</code> neutral · danger, <code>size</code> small · medium · large, <code>loading</code>, <code>disabled</code>, <code>type</code>, <code>to</code>, <code>href</code>, <code>newTab</code>, <code>nofollow</code>, <code>iconOnly</code>, <code>ariaLabel</code></td><td>default, <code>#icon</code></td><td>28, 32 or 36px tall. One primary per surface. <code>loading</code> puts a spinner where the icon goes and makes it inert. <code>to</code> a route, <code>href</code> a link outside the router (<code>newTab</code>: <code>rel="noopener noreferrer"</code>; <code>nofollow</code>), with the button's look.</td></tr>
    </tbody>
  </table>

  <h2>Tokens</h2>
  <table>
    <thead><tr><th>Token</th><th>Default</th><th></th></tr></thead>
    <tbody>
      <tr><td><code>--ik-control-height</code></td><td>36px</td><td></td></tr>
      <tr><td><code>--ik-control-radius</code></td><td>9px</td><td></td></tr>
      <tr><td><code>--ik-control-padding</code></td><td>11px</td><td>The text's inset.</td></tr>
      <tr><td><code>--ik-control-background</code></td><td>rgba(255,255,255,.05)</td><td></td></tr>
      <tr><td><code>--ik-control-boundary</code></td><td>rgba(255,255,255,.08)</td><td>The 1px inset line at rest; the brand colour on focus, the danger colour in an invalid field.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Every control" description="In a FormStack with a FormGrid; the name shows an error past 20 characters." :code="InputsBasicSource" width="full">
    <InputsBasic />
  </Example>
  <Example title="Floating field" description="Field floating, the auth forms' shape: the caption inside the empty box, up at its top edge on focus or with a value. A password of three characters or fewer shows the error." :code="FloatingFieldExampleSource">
    <FloatingFieldExample />
  </Example>
  <Example title="ComboBox" description="One choice typed into, several as chips, tags that can be made up (type one, Enter)." :code="ComboBoxExampleSource" width="full">
    <ComboBoxExample />
  </Example>
  <Example title="Buttons" description="Looks, tones and sizes." :code="ButtonsSource" width="full">
    <Buttons />
  </Example>
  <Example title="useRecordSearch" description="A search on the server: searching, failed with a retry, nobody found, found. An answer that comes late is dropped, an emptied box cancels." :code="RecordSearchSource">
    <RecordSearchExample />
  </Example>
</template>

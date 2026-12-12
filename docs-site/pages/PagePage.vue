<script setup lang="ts">
import Example from '../components/Example.vue'
import PageFrameExample from '../examples/PageFrameExample.vue'
import PageFrameSource from '../examples/PageFrameExample.vue?raw'
import PageHeaderExample from '../examples/PageHeaderExample.vue'
import PageHeaderSource from '../examples/PageHeaderExample.vue?raw'
import DashboardHeaderExample from '../examples/DashboardHeaderExample.vue'
import DashboardHeaderSource from '../examples/DashboardHeaderExample.vue?raw'
</script>

<template>
  <h1>PageShell, PageHeader, PageAction, DashboardHeader</h1>
  <p class="lead">
    The page's frame: the shell that owns the page's margins, the header that names the page and
    holds what it can do, the page's one primary action that floats on a phone, and the dashboard's
    greeting. The four root components every page still imported once its cards, rows, forms and
    notices were on v2.
  </p>
  <pre class="ex__code"><code>import { DashboardHeader, PageAction, PageHeader, PageShell } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>PageShell</code></td><td>none; attributes land on the <code>&lt;main&gt;</code></td><td>default (the page)</td><td>The page's <code>&lt;main&gt;</code>. 26px above the header and a 16px gutter at each side on a desktop, 18px and 12px on a phone (with the Card's inset, a card's text sits 36px and 28px from the pane's edge); its rows (a <code>PageHeader</code>, cards, a notice) one card step apart (<code>--ik-card-step</code>, 16px) in one column as wide as the pane; 48px under the last row and the phone's safe area, 96px while a <code>PageAction</code> floats over the page, so the last row scrolls out from under the button. No page sets any of it: the root's <code>padding-bottom</code>, <code>max-width</code> and <code>content-class</code> are not ported.</td></tr>
      <tr><td><code>PageHeader</code></td><td><code>title</code>, <code>eyebrow</code>, <code>description</code></td><td><code>#title</code>, <code>#description</code>, <code>#meta</code>, <code>#actions</code></td><td>The page's one <code>&lt;h1&gt;</code>: 25px bold on a 28px line that breaks anywhere (a login wraps rather than runs off a phone), 14px in from a 3px brand bar 30px tall. <code>eyebrow</code> in 12px monospace capitals 6px above it (the bar then covers both, 48px); <code>description</code> 14px muted 7px under it, no wider than 680px; <code>#meta</code> a wrapping row of chips or a path 8px under that. <code>#actions</code> is rendered once, in a box the title's line tall at the top right (on the title's line, and with an <code>eyebrow</code> on the eyebrow's: at the same height on every page), so a 28px <code>CardAction</code> fits and a 32px <code>Button</code> overhangs 2px each way; the copy keeps the smaller of 55% of the width and its own natural width (what its longest line takes unwrapped, measured by the header as it resizes), so actions stay on the line of a short title whenever they fit beside it, and actions that need more drop under it, 12px below, still at the right end. The root's <code>#mobile-actions</code> is not ported: a phone-only control is <code>v-if="isPhone"</code> (<code>useMediaQuery</code>), rendered once.</td></tr>
      <tr><td><code>PageAction</code></td><td><code>label</code>, <code>disabled</code>, <code>loading</code>, <code>to</code></td><td><code>#icon</code></td><td>The page's primary action, in <code>#actions</code>. On a desktop a primary <code>Button</code> in the row; on a phone a floating button instead, fixed at the right gutter 14px above the bottom (and the safe area), 42px tall with a 12px radius and a shadow, on the body so no pane clips it. Once the page has scrolled 96px it folds to its icon (a 42px square; the label is its name and its tooltip) and opens again at the top; without an icon it keeps its label. One or the other is rendered, never both. A <code>Modal</code> is on the top layer, so the button is under its backdrop while one is open: the root's <code>floating-hidden</code> is not ported, nor <code>floating-compact</code> and <code>collapse-after</code>.</td></tr>
      <tr><td><code>DashboardHeader</code></td><td><code>username</code>, <code>locale</code></td><td><code>#description</code>, <code>#meta</code>, <code>#actions</code></td><td>A <code>PageHeader</code> whose title is the greeting for the hour ("Good afternoon") and the login in the brand colour, on one line and cut with "…" (the whole of it is its tooltip); whose description is the day with its ISO week ("Sat, October 24, 2026 · week 43", in the kit's monospace, the browser's long form for <code>locale</code>), kept current by the minute. <code>#description</code> for a day written another way. The root's <code>range</code> and <code>range-label</code> (its <code>RangePicker</code>: segments on a desktop, a chip opening a sheet on a phone) are not ported: v2 has no chip and sheet yet, so a range is a <code>SegmentedPicker</code> the page binds in <code>#actions</code>, which drops under the greeting on a phone. <code>dashboardGreeting</code>, <code>dashboardDateLabel</code> and <code>dashboardIsoWeek</code> are exported for a header of an application's own.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="The page" description="A shell with a header, a ⋮ and the page's action, and two cards. Narrow the window to a phone's width: the action leaves the row and floats at the window's bottom right; scroll, and it folds to its icon." :code="PageFrameSource" width="full">
    <PageFrameExample />
  </Example>
  <Example title="PageHeader" description="An eyebrow over an editor's name with its Save and ⋮ at the top right, as high as on a page without one (narrow the window: they drop under the name); a Thing's name with its path and chips, icon actions on its line; a login as a title; a bare one." :code="PageHeaderSource" width="full">
    <PageHeaderExample />
  </Example>
  <Example title="DashboardHeader" description="The greeting and the login with the day under it, a reporting period in the actions and chips in the meta row; the longest login there is, on one line." :code="DashboardHeaderSource" width="full">
    <DashboardHeaderExample />
  </Example>
</template>

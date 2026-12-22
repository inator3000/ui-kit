<script setup lang="ts">
import Example from '../components/Example.vue'
import FilterToolbarExample from '../examples/FilterToolbarExample.vue'
import FilterToolbarSource from '../examples/FilterToolbarExample.vue?raw'
import InfoTipExample from '../examples/InfoTipExample.vue'
import InfoTipSource from '../examples/InfoTipExample.vue?raw'
</script>

<template>
  <h1>FilterToolbar, FilterField, SelectChip, AutoLoadMore, InfoTip</h1>
  <p class="lead">
    A list page's filter layer: the row over the list with its search, a Filters button whose panel
    holds the other filters, and the list's own controls after it; a pill that picks one of a few
    (a sort, a scope); the end of the list that asks for the next page as it comes near; and a tip
    under a thing in the page that a touch screen can open too. The five root components every
    list page still imported once its frame, cards and rows were on v2.
  </p>
  <pre class="ex__code"><code>import { FilterToolbar, FilterField, SelectChip, AutoLoadMore, InfoTip, type SelectChipOption } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>FilterToolbar</code></td>
        <td><code>v-model:search</code>, <code>v-model:show-filters</code>, <code>active-count</code>, <code>search-placeholder</code> ("Search…"), <code>search-aria-label</code> ("Search"), <code>search-disabled</code>, <code>filter-label</code> ("Filters"), <code>reset-label</code> ("Reset filters"), <code>done-label</code> ("Done")</td>
        <td>default (the <code>FilterField</code>s), <code>#search</code>, <code>#trailing</code>; <code>reset</code></td>
        <td>One row with 10px between its parts: the search (a <code>SearchInput</code>, 200px at the least, <code>enterkeyhint="search"</code> so a phone's keyboard says Search) takes the width the others leave; <code>#search</code> puts the application's own control there instead, stretched across the same place (<code>v-model:search</code> and the search props then unused); the Filters button is its height (36px), the trailing part stands at the right end. Rendered once whatever the width: on a phone (767px and under) the trailing part takes a line of its own under the search, 10px below, so a page keeps one toolbar and one set of controls. Without filter fields there is no button. The button carries a funnel, the words and, while <code>active-count</code> is above zero, the count in a brand pill. On a desktop it opens a popover on the top layer under its right end, 6px below, 320px wide, with the fields 12px apart and a Reset button under them (disabled at zero); focus goes to the panel itself (named, no ring), Tab to the first field, Escape closes it and puts focus back on the button, a press or focus outside closes it; it flips above where the screen below is short and slides inside the viewport. On a phone the panel is a <code>Modal</code>, a bottom sheet there, with Reset and Done in its footer; the sheet itself takes focus, not its first field. Either Reset emits <code>reset</code> and the application clears its filters (the panel stays open, so the user sees them clear). Attributes land on the row.</td>
      </tr>
      <tr>
        <td><code>FilterField</code></td>
        <td><code>label</code>, <code>group</code></td>
        <td>default (the control)</td>
        <td>A filter's caption over its control: the kit's monospace at 10px, bold, spaced capitals, muted, 6px above the control. A <code>&lt;label&gt;</code>, so a click on the caption focuses the one control it holds (a <code>Select</code>, a <code>ComboBox</code>, a <code>DateInput</code>) and names it; <code>group</code> makes it a <code>&lt;fieldset&gt;</code> with the caption as its legend, for controls a label must not wrap (a <code>SegmentedPicker</code>'s buttons, two dates). In a toolbar's panel or anywhere a filter stands on its own (a week picker over a table).</td>
      </tr>
      <tr>
        <td><code>SelectChip</code></td>
        <td><code>v-model</code>, <code>options</code>, <code>aria-label</code> ("Choose an option"), <code>placeholder</code>, <code>disabled</code>, <code>cancel-label</code> ("Cancel"), <code>mobile-sheet</code></td>
        <td><code>update:modelValue</code></td>
        <td>One choice among a few as a pill with the chosen one's word and a chevron: 28px tall in the monospace at 12px bold, a faint fill under a 1px frame, named for a screen reader as "<code>aria-label</code>: the word". Pressing it opens the kit's list panel as a popover on the top layer under its right end, 4px below, 160px wide at the least, 34px rows, the chosen one in the brand colour with a check; a <code>listbox</code> of <code>option</code>s: Enter, Space or an arrow opens it with the chosen row focused, arrows move (wrapping, skipping a disabled row), Home and End, Enter or Space chooses, Escape closes and refocuses the pill, Tab closes and moves on. Choosing closes the list and puts focus back on the pill first, then emits (nothing for the option already chosen). On a phone the list is the kit's action sheet: 48px rows and a Cancel row, closed at once by a choice. An option is <code>{ value, label, menuLabel?, disabled? }</code>: <code>menuLabel</code> is the row's words when the pill's are short for them ("Recently added" for "Added"); a value may be null.</td>
      </tr>
      <tr>
        <td><code>AutoLoadMore</code></td>
        <td><code>pager</code>, <code>ahead-px</code> (600), <code>label</code> ("Load more"), <code>loading-label</code> ("Loading more…"), <code>retry-label</code> ("Try again"), <code>manual</code>, <code>subject</code></td>
        <td>—; exposes <code>check()</code></td>
        <td>The end of a list that grows with the page: an <code>IntersectionObserver</code> asks the pager for the next page once the row comes within <code>ahead-px</code> of the bottom of the box the list scrolls in, so a page follows the last one without a scroll while the content does not fill the screen; nothing is asked for while a page loads, past the last page, or after a failed one until it is retried, and a page that added nothing pauses it until the button is pressed. While a page loads: a spinner and the words in the dim text, the row 48px, the same words in a <code>status</code>. A failed page: the error in the danger colour as an <code>alert</code> and a small "Try again". Without an observer, after a pause and after a failure the button is shown; otherwise it is kept for the keyboard alone, shown while it has focus. With <code>manual</code>, for a list in the middle of a page, nothing loads by itself and the button always shows, at the start of the row; <code>subject</code> says to a screen reader which list it belongs to. The pager is anything with <code>hasMore</code>, <code>canAppend</code>, <code>loadingMore</code>, <code>loadMoreError</code> and <code>append()</code> (each a ref, a getter or a value; the root's <code>useCursorPager</code> fits as it is), and <code>items</code> for the pause. <code>usePageAutoLoad</code> itself is exported from v2 too.</td>
      </tr>
      <tr>
        <td><code>InfoTip</code></td>
        <td>—</td>
        <td><code>#trigger</code>, default (the tip)</td>
        <td>A tip under a thing in the page that a touch screen can open too. The trigger is a button that looks like what it holds (no chrome; the brand ring on keyboard focus); the tip is a popover on the top layer under the trigger's left end, 6px below, 280px wide at the most, the kit's second surface on a 10px radius, 12.5px type; flipped above where the screen below is short, slid inside the viewport, and it takes the pointer though a row's actions around it do not. Where the pointer can hover, hovering the trigger or the tip keeps it open (the pointer may cross the gap); where it cannot, a tap opens and closes it and a tap elsewhere closes it. Keyboard focus that shows a ring opens it, Enter or Space toggles it, Escape closes it wherever focus is and only it (a <code>Modal</code> around the trigger stays). <code>aria-expanded</code> on the trigger and <code>aria-describedby</code> to the tip (<code>role="tooltip"</code>) while it is open. <code>class</code> and <code>style</code> land on the box, every other attribute on the trigger.</td>
      </tr>
    </tbody>
  </table>

  <h2>Not ported</h2>
  <p>
    The root <code>FilterToolbar</code>'s <code>search-input-props</code> (the search says <code>enterkeyhint="search"</code> and
    <code>autocomplete="off"</code> on its own, which is all any application passed), <code>popover-width</code> (the panel is 320px;
    a filter that wants two columns is two <code>FilterField</code>s in a <code>FormGrid</code>), <code>button-size</code> (the button is the
    search's height, so the row is one height) and <code>placement</code> (under the button's right end, flipped above when it must). The
    root <code>FilterField</code>'s <code>columns</code> (no application passed it). The root <code>SelectChip</code> rendered the root
    <code>ActionMenu</code> with a <code>#trigger</code>; this one has a list of its own, a <code>listbox</code> rather than a
    <code>menu</code>. The root <code>InfoTip</code>'s <code>placement</code> and <code>width</code> (no application passed them). The
    root <code>FilterPopover</code> on its own (healthinator's and movieinator's filter buttons without a search): a
    <code>FilterToolbar</code> without a search is not offered yet.
  </p>

  <h2>Examples</h2>
  <Example title="FilterToolbar, FilterField, SelectChip, AutoLoadMore" description="A Things page: the search, three filters in the panel, a sort chip and a view chip after the button; the list grows by a page as its end comes near, failing once to show the retry. Narrow the window to a phone's width: the chips take a line under the search, the panel and the lists open as sheets." :code="FilterToolbarSource" width="full">
    <FilterToolbarExample />
  </Example>
  <Example title="InfoTip" description="A chip at a row's end with the breakdown of what is inside; a term in prose with its definition. Hover, tap on a touch screen, or Tab to it." :code="InfoTipSource" width="full">
    <InfoTipExample />
  </Example>
</template>

<script setup lang="ts">
import Example from '../components/Example.vue'
import MetricsExample from '../examples/MetricsExample.vue'
import MetricsSource from '../examples/MetricsExample.vue?raw'
import RankedBarRowExample from '../examples/RankedBarRowExample.vue'
import RankedBarRowSource from '../examples/RankedBarRowExample.vue?raw'
</script>

<template>
  <h1>MetricCard, MetricGrid, RankedBarRow</h1>
  <p class="lead">
    A dashboard's figures: one count or amount with its name on a card, a row of those as many
    across as fit, and a ranking of names by how much of the top one each has. The three root
    components every dashboard still imported once its header, cards and rows were on v2.
  </p>
  <pre class="ex__code"><code>import { MetricCard, MetricGrid, RankedBarRow } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>MetricCard</code></td>
        <td><code>label</code>, <code>value</code> (a number, a string or null), <code>tone</code> neutral · brand · info · success · warning · danger, <code>color</code>, <code>value-size</code> small · medium · large, <code>compact</code>, <code>interactive</code>, <code>to</code></td>
        <td><code>#label</code>, <code>#value</code>, default (more under the figure), <code>#meta</code>; <code>click</code></td>
        <td>One figure with its name on a <code>Card</code> (the same surface, frame and corners as every card). The label in the kit's monospace at 10px, bold, spaced capitals, muted, one line cut with an ellipsis; the figure under it in the monospace at 24px bold with even digits (<code>value-size</code> medium 28px, large 36px) in the tone's colour, neutral being the strong text, or <code>color</code>'s, a colour of the card's own (a class's, an envelope's); the default slot under that (a sparkline); the meta line last, 12px muted. A number is grouped for the locale ("12,345"), null is an em dash, a string is as given; <code>#value</code> writes the figure itself (a unit after it, a signed amount). The Card's step (16px) above and below and its inset (20px, 16px on a phone) at the sides, the parts 8px apart; <code>compact</code> is 12px above and below, 4px less at the sides, 6px apart. <code>to</code> makes the whole card a link to that route, <code>interactive</code> a button that emits <code>click</code>: the frame and the surface lift a little under the pointer, the brand ring on focus. Otherwise a <code>&lt;div&gt;</code>, nothing for Tab to stop on. Attributes (<code>aria-busy</code>) land on the card.</td>
      </tr>
      <tr>
        <td><code>MetricGrid</code></td>
        <td><code>min</code> (140), <code>columns</code></td>
        <td>default (the cards)</td>
        <td>A CSS grid of as many columns as fit, each at least <code>min</code> px and sharing the rest, one card step (16px, the page's own gap) between them, so a grid of metrics stands in a <code>PageShell</code> as one of its rows and its cards are as far apart as the rows. Four cards on a desktop pane are four columns; on a phone two fit side by side and a third wraps; a phone too narrow for two of <code>min</code> shows one, and a card that wants a line to itself there asks for a wider <code>min</code>. <code>columns</code> caps the count (six totals in two rows of three, a modal's two by two) by giving each column a floor of its share of the row; fewer cards than columns stretch to fill it.</td>
      </tr>
      <tr>
        <td><code>RankedBarRow</code></td>
        <td><code>label</code>, <code>value</code>, <code>max</code>, <code>value-label</code>, <code>tone</code> (brand), <code>color</code>, <code>to</code></td>
        <td><code>#label</code>, <code>#leading</code>, <code>#value</code></td>
        <td>One line of a ranking: the name (13px, one line, cut with an ellipsis; <code>#leading</code> an 18px glyph or mark before it, decorative), a rail (8px, rounded, the kit's second surface) with the bar as long as <code>value</code> is of <code>max</code> (the top row's value, so it fills the rail) in the tone's colour or <code>color</code>'s, and the figure at the end (the monospace at 12px bold with even digits, right-aligned, never wrapping): the grouped number, <code>value-label</code>'s words ("$1,240.50"), or <code>#value</code>'s markup. The rail is a <code>meter</code> named by the label, its value of its max, its text the figure as shown. The name is 120 to 180px, the rail the rest, the figure's column 72px at the least so the rails of a ranking line up, 12px between; on a phone the name and the figure share the first line and the rail runs the full width 6px under them. Rows that follow each other stand 10px apart, so a card's content needs no grid of its own. <code>to</code> makes the whole row a link with a <code>Row</code>'s hover underlay.</td>
      </tr>
    </tbody>
  </table>

  <h2>Not ported</h2>
  <p>
    The root <code>MetricCard</code>'s <code>as</code> (a link is <code>to</code>, a button <code>interactive</code>),
    <code>surface</code> (the card is the <code>Card</code>; the root's "inset" look is gone) and <code>#trend</code>
    (no application had one: the meta line says it). The root's tones <code>positive</code> and <code>negative</code>
    are the kit's <code>success</code> and <code>danger</code>, its <code>value-size</code> <code>sm</code> · <code>md</code> · <code>lg</code>
    the kit's <code>small</code> · <code>medium</code> · <code>large</code>. The root <code>MetricGrid</code>'s
    <code>mobile-columns</code>: the width decides (two on a phone when two fit, which every application but one asked
    for; that one sets <code>min</code>). The root <code>RankedBarRow</code>'s <code>tone</code> as a CSS colour: a colour of
    the row's own is <code>color</code>, <code>tone</code> is one of the kit's six.
  </p>

  <h2>Examples</h2>
  <Example title="MetricCard, MetricGrid" description="A dashboard's four counts, each a link; three money figures at the large size with a sparkline and a colour of its own; a compact grid of small counts capped at three across. Narrow the window to a phone's width: two across, then one." :code="MetricsSource" width="full">
    <MetricsExample />
  </Example>
  <Example title="RankedBarRow" description="Classes by how many things, each row a link to its class; what was spent, as money, with a mark before each name. Narrow the window and the rail takes a line of its own." :code="RankedBarRowSource" width="full">
    <RankedBarRowExample />
  </Example>
</template>

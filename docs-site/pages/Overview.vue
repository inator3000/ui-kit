<template>
  <h1>v2: the clean layer</h1>
  <p class="lead">
    <code>@inator3000/ui-kit/v2</code> is the kit rewritten one component at a time: each owns its
    geometry, nothing is assembled or aligned by the application, and nothing in it leans on the
    legacy root.
  </p>
  <h2>Rules</h2>
  <p>
    <strong>One-way dependency.</strong> A v2 module imports v2 and <code>vue</code>, nothing else;
    a test holds the line. The root may use v2 inside a legacy composite. v2 never imports the root.
  </p>
  <p>
    <strong>Visible layers.</strong> v2 classes are <code>ik-*</code>, tokens <code>--ik-*</code>.
    Colours (<code>--color-*</code>) and the base rules live in <code>style/core.css</code>; a brand
    set once colours every component.
  </p>
  <p>
    <strong>Stylesheets.</strong> <code>@inator3000/ui-kit/v2.css</code> holds the components;
    <code>style/core.css</code> holds the tokens, fonts and base rules, then includes v2.css. Since
    3.0.0 there is no root entry and no <code>style.css</code>.
  </p>
  <p>
    <strong>No shims.</strong> A v2 component renders no legacy class, takes no legacy prop and
    wraps no legacy component. Wanted behaviour is ported; the rest is not wanted.
  </p>
  <h2>Geometry</h2>
  <p>
    A card has one vertical step, <code>--ik-card-step</code> (16px): edge to title, title to the
    first line, last line to the edge. The sides keep <code>--ik-card-inset</code> (20px, 16px on a
    phone). A header action's glyph sits on the inset; its button reaches into it. No line under a
    header and none between rows: on this background a divider is not seen, and a line that is not
    seen reads as dirt.
  </p>
  <h2>Using it</h2>
  <pre class="ex__code"><code>import { Card, CardHeader, CardContent } from '@inator3000/ui-kit/v2'
import '@inator3000/ui-kit/style/core.css'   // tokens, fonts, base rules, then v2.css</code></pre>
  <p>Pick a brand at the top left: every component here renders in that application's colours.</p>
</template>

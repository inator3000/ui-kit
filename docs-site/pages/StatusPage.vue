<template>
  <h1>Migration status</h1>
  <p class="lead">
    What of the root has a v2 replacement, what is next, and what still lives only in the root.
    The source of truth is <code>docs/v2.md</code>; <code>npm run v2:status -- &lt;app&gt;/frontend/src</code>
    counts an application's imports from each layer.
  </p>
  <table>
    <thead>
      <tr><th>Root component</th><th>v2</th><th>State</th><th>Notes</th></tr>
    </thead>
    <tbody>
      <tr>
        <td><code>PageCard</code> + <code>SectionHeader</code> + <code>.inator-page-card__body</code></td>
        <td><code>Card</code>, <code>CardHeader</code>, <code>CardContent</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The three were assembled by hand in every card and no two came out the same. <code>SectionHeader</code> stays for a heading outside a card; <code>PageCard</code> for a form or a search card.</td>
      </tr>
      <tr>
        <td><code>InteractiveRow</code> in a flush card</td>
        <td><code>CardRows</code> + <code>Row</code></td>
        <td><span class="st st--pending">pending</span></td>
        <td>Next: <code>CardRows</code> without a clean row would have to style the legacy one.</td>
      </tr>
      <tr>
        <td><code>CardAction</code></td>
        <td>—</td>
        <td><span class="st st--pending">pending</span></td>
        <td>Used inside <code>CardHeader#actions</code> from the root for now (root into v2 is allowed).</td>
      </tr>
      <tr>
        <td>everything else</td>
        <td>—</td>
        <td><span class="st st--pending">pending</span></td>
        <td></td>
      </tr>
    </tbody>
  </table>
  <p>
    <strong>mixed</strong> marks a root composite that renders v2 inside; none yet.
  </p>
</template>

<style>
.st { display: inline-block; padding: 1px 8px; border-radius: 999px; font-family: var(--ik-font-mono); font-size: 11.5px; }
.st--ported { background: rgba(91, 231, 169, .14); color: #5be7a9; }
.st--pending { background: var(--color-surface-2); color: var(--color-text-muted); }
.st--mixed { background: color-mix(in srgb, var(--color-brand) 16%, transparent); color: var(--color-brand); }
</style>

<script setup lang="ts">
import Example from '../components/Example.vue'
import AppScaffoldExample from '../examples/AppScaffoldExample.vue'
import AppScaffoldSource from '../examples/AppScaffoldExample.vue?raw'
</script>

<template>
  <h1>AppScaffold, nav, NotFoundPage</h1>
  <p class="lead">
    The application's frame: the sidebar with its nav on a desktop, the bar and the drawer on a phone,
    the public pages without it, the sign-out and the toasts. The root's <code>AppScaffold</code> on
    native elements, without naive-ui; with it, an application imports its whole frame from v2.
  </p>
  <pre class="ex__code"><code>import { AppScaffold, NotFoundPage, menuItem, menuGroup, menuDivider, navIcons, installInatorRouterLifecycle } from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Part</th><th>Props</th><th>Slots, events</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>AppScaffold</code></td><td><code>authenticated</code>, <code>public-page</code>, <code>brand-name</code>, <code>nav</code>, <code>bottom-nav</code>, <code>account</code>, <code>workspaces</code>, <code>active-workspace</code>, <code>account-label</code>, <code>workspaces-label</code>, <code>current</code>, <code>expanded</code>, <code>sign-out</code>, <code>login-path</code>, <code>sign-out-failed-message</code>, <code>toast-dismiss-label</code>, <code>brand-colors</code>, <code>focus-mode</code>, <code>desktop-focus</code>, <code>compact-height-focus</code>, <code>content-mode</code>, <code>content-max-width</code>, <code>favicon-src</code> · <code>-alt</code> · <code>-size</code>, <code>home-aria-label</code>, <code>nav-label</code>, <code>open-menu-label</code>, <code>collapse-label</code>, <code>expand-label</code>, <code>persist-sidebar</code>, <code>sidebar-storage-key</code>, <code>pull-to-refresh</code></td><td>default (the page), <code>#public</code>, <code>#brand</code>, <code>#footer</code>; <code>select</code> (an action key), <code>select-workspace</code> (a workspace's id)</td><td>Signed out or on a public route, <code>#public</code> alone. Signed in, on a desktop: a 200px sidebar (the wordmark a link home, the nav in rows 40px tall and 4px apart on rounded pills (an 18px icon, 14px labels at 500, the current page at 600), the credits), collapsed to 64px by the small « at the credits' right end ("Collapse sidebar"; collapsed, a » centred; remembered). With <code>account</code> (<code>{ name, subtitle? }</code>) the sidebar's foot is an account block: the active one of <code>workspaces</code> (<code>{ id, name }[]</code>, <code>active-workspace</code>) over the user's name, or the user alone; it opens a menu with the user, the workspaces to switch to (two or more; <code>select-workspace</code>) and the <code>bottom-nav</code> entries (Settings, Sign out); without it, <code>bottom-nav</code> is rows at the bottom of the nav. The page in its own pane 12px in, 1200px at the widest, the scrollbar's room kept so a page that grows moves nothing sideways. On a phone (767px and narrower): a 57px bar with the ☰ and the wordmark, the page 16px in (pull down to reload), the nav in a 280px drawer on a native <code>&lt;dialog&gt;</code>. The current page's entry is <code>current</code> or the route's longest parent, <code>aria-current="page"</code>. A route entry is a link the scaffold follows; an action key is <code>select</code>, except <code>__logout</code> with <code>sign-out</code>: the scaffold signs out, opens the login page at once and, if the server did not confirm, says so there with a retry. <code>brand-colors</code> (<code>{ primary, primaryHover, primaryPressed }</code>) sets <code>--color-brand</code> on the document; no naive theme. <code>focus-mode</code> and <code>content-mode="surface"</code> as on the root.</td></tr>
      <tr><td><code>menuItem(label, key, icon?, { badge })</code>, <code>menuGroup(label, key, icon, children)</code>, <code>menuDivider()</code></td><td colspan="2">plain data: <code>{ label, key, icon, badge, children }</code></td><td>A key starting with <code>/</code> is a link to that route, any other an action. The icon is <code>navIcons</code>' for the key's last segment or the label when not given, <code>null</code> for none. A badge (a string, a ref or a getter) stands at the row's end, a dot on the icon in the collapsed sidebar.</td></tr>
      <tr><td><code>NotFoundPage</code></td><td><code>title</code>, <code>empty-title</code>, <code>description</code>, <code>back-label</code>, <code>home-label</code>, <code>home-path</code>, <code>show-back</code></td><td><code>#actions</code></td><td>A <code>PageShell</code> with the page's header and an <code>EmptyState</code> in a <code>Card</code>: Go back and a link home.</td></tr>
      <tr><td><code>installInatorRouterLifecycle</code></td><td colspan="2">the root's options</td><td>The root's, moved under v2: the sign-in guard with <code>?next=</code>, the page title, the reload after a deploy, the scroll offsets of the scaffold's pane.</td></tr>
    </tbody>
  </table>

  <h2>Example</h2>
  <Example title="The frame" description="A page in the frame: choose an entry and it becomes the current page; open and close Lists; open the account at the sidebar's foot and switch workspaces, or go to Settings; collapse the sidebar with the « beside the credits; Sign out is an action here (a toast says what was selected). At a phone's width, the ☰ opens the drawer." :code="AppScaffoldSource" width="full">
    <AppScaffoldExample />
  </Example>
</template>

<script setup lang="ts">
import Example from '../components/Example.vue'
import PhoneTabsExample from '../examples/PhoneTabsExample.vue'
import PhoneTabsSource from '../examples/PhoneTabsExample.vue?raw'
</script>

<template>
  <h1>Phone tab bar</h1>
  <p class="lead">
    Opt-in with <code>AppScaffold</code>'s <code>phone-tabs</code>: on a phone (767px and narrower) the ☰ and drawer give
    way to a tab bar at the foot, four tabs and More; <code>phone-tabs-style="floating"</code> makes it a glass pill over
    the page. Thinginator's nav: Dashboard, Things, Lists and Maintenance (badge 3) are tabs; Classes, the account, the
    workspaces, Settings and Sign out are in More's sheet. Sign out there asks first.
  </p>
  <ul>
    <li><code>menuItem(…, { phoneTab: true })</code> marks the four that get a tab when the nav has more than fits; the
      rest go to More. Groups and actions never take a slot.</li>
    <li><code>phone-tabs-more="always"</code> keeps More (and with it the account) even when every entry would fit.</li>
    <li><code>phone-action</code> adds a centre "+"; <code>more-label</code> and <code>sign-out-confirm-title</code>,
      <code>-text</code>, <code>-label</code> set the words.</li>
    <li>On a desktop nothing changes: the sidebar and the account menu.</li>
  </ul>
  <p>
    <a class="pt-open" href="#phone-tabs/full">Open full screen</a>
    — the scaffold alone, without the docs' frame. Open it on a phone (767px and narrower) to get the bar; on a
    desktop it is the sidebar. Reload to come back to the docs, or go back. For long lists add
    <code>?ws=20</code> (workspaces), <code>?pages=12</code> (pages in More) or <code>?groups=1</code> (a nav group), e.g.
    <code>#phone-tabs/full?ws=20&amp;pages=12&amp;groups=1</code>.
  </p>
  <pre class="ex__code"><code>&lt;AppScaffold phone-tabs phone-tabs-more="always" phone-tabs-style="floating" :nav="nav" … /&gt;
menuItem('Maintenance', '/maintenance', navIcons.tasks, { badge: '3', phoneTab: true })</code></pre>

  <h2>Example</h2>
  <Example title="Thinginator's frame" description="The same frame in a box. At a desktop's width it shows the sidebar; open it full screen on a phone for the tab bar." :code="PhoneTabsSource" width="full">
    <div class="pt-box"><PhoneTabsExample /></div>
  </Example>
</template>

<style scoped>
.pt-open {
  display: inline-block;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--color-brand);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}
.pt-box {
  --ik-app-height: 640px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
</style>

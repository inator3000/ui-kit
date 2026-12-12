<script setup lang="ts">
import Example from '../components/Example.vue'
import PushRowExample from '../examples/PushRowExample.vue'
import PushRowSource from '../examples/PushRowExample.vue?raw'
</script>

<template>
  <h1>Push notifications</h1>
  <p class="lead">
    A device's notifications on and off: the browser half of the kits' Web Push. The backend kit sends,
    replaces and withdraws notifications by tag; the service worker from <code>inatorPushServiceWorker()</code>
    shows and closes them. Wiring and platform limits: <code>docs/push.md</code>.
  </p>
  <pre class="ex__code"><code>import { PushDeviceList, PushNotificationsRow, usePushNotifications, registerPushServiceWorker } from '@inator3000/ui-kit/v2'
import { inatorPushServiceWorker } from '@inator3000/ui-kit/vite'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Part</th><th>Takes</th><th>Does</th></tr></thead>
    <tbody>
      <tr><td><code>PushNotificationsRow</code></td><td><code>push</code>, <code>labels</code></td><td>A <code>ToggleField</code> whose note says what the switch does or why it cannot move (no Web Push, an iPhone tab that must go to the Home Screen first, a blocked permission) and shows the last failure. No test of its own: <code>PushDeviceList</code> sends one to each device, this one included. <code>test</code> ("Send a test" under the note) is deprecated since 2.33.0 and removed in 3.0.</td></tr>
      <tr><td><code>PushDeviceList</code></td><td><code>push</code>, <code>test</code> (on), <code>labels</code>, <code>locale</code></td><td>The user's devices under the row: a name per device (what the browser called itself, renamable with the pencil), "Added 3 days ago · last sent today", <em>This device</em> on the browser the page is in, Send test to that device and Remove (another device: asks, then the backend stops sending to it even while it is offline; this device: off, as the switch).</td></tr>
      <tr><td><code>usePushNotifications</code></td><td><code>api</code>, <code>basePath</code> (<code>/push</code>), <code>url</code> (<code>/sw.js</code>), <code>navigate</code>, <code>immediate</code></td><td>Permission, subscription and <code>enable</code> · <code>disable</code> · <code>sync</code> · <code>sendTest</code> against the backend kit's routes.</td></tr>
      <tr><td><code>registerPushServiceWorker</code></td><td><code>url</code>, <code>navigate</code></td><td>Registers the worker once at start-up and hands a notification click's path to the router.</td></tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="Settings row and devices" description="Each state the row can be in, with the device list under it; the switch, the tests, a rename and a removal answer after a short wait, as the backend does." :code="PushRowSource">
    <PushRowExample />
  </Example>
</template>

// A v2 PageShell 300px down the page with a `position: fixed; top: 0` bar
// inside its content, for v2-page-shell-fixed-browser.test.mjs: once the
// page's fade has run, the bar is placed against the screen, not the page.
import { createApp, h } from 'vue'
import { PageShell } from '../../dist/v2.js'

createApp({
  render: () => h('div', { style: 'padding-top: 300px' }, [
    h(PageShell, null, {
      default: () => [
        h('div', { id: 'fixed-bar', style: 'position: fixed; top: 0; left: 0; right: 0; height: 40px' }, 'Save'),
        h('p', null, 'content'),
      ],
    }),
  ]),
}).mount('#app')

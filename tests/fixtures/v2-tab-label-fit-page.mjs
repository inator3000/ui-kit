// A v2 AppScaffold with the phone tab bar, for v2-tab-label-fit-browser.test.mjs:
// thinginator's tabs (Dashboard, Things, Lists, Maintenance with a badge of
// 38) and More. `?scale=1.3` raises the labels' size as a phone's own text
// scaling does (the text grows, the layout does not); `?style=docked` docks
// the bar; `?action=1` adds the centre "+" (Lists moves to More: five slots at most); `?words=long` gives every tab a
// long label, More too, `?more=long` More alone; `window.lengthen()` swaps the
// labels for those long ones after mounting, as a change of language does,
// `window.renameMore()` More's alone.
import { computed, createApp, h, ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { AppScaffold, menuItem, navIcons } from '../../dist/v2.js'

const query = new URLSearchParams(location.search)
const scale = Number(query.get('scale') ?? 1)
if (scale !== 1) {
  const style = document.createElement('style')
  style.textContent = `html body .ik-app-tabs .ik-app-tabs__label { font-size: ${10 * scale}px }`
  document.head.append(style)
}

const tab = { phoneTab: true }
const words = ref(query.get('words') === 'long')
const moreWords = ref(query.get('more') === 'long' || words.value)
window.lengthen = () => { words.value = true; moreWords.value = true }
window.renameMore = () => { moreWords.value = true }
const nav = computed(() => {
  const long = words.value
  return [
  menuItem(long ? 'Übersichtsseite' : 'Dashboard', '/', navIcons.dashboard, tab),
  menuItem(long ? 'Gegenstände' : 'Things', '/things', navIcons.inventory, tab),
  menuItem(long ? 'Einkaufslisten' : 'Lists', '/lists', navIcons.lists, query.get('action') ? {} : tab),
  menuItem(long ? 'Instandhaltung' : 'Maintenance', '/maintenance', navIcons.tasks, { badge: '38', ...tab }),
  menuItem('Labels', '/labels', navIcons.categories),
  ]
})

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/:rest(.*)*', component: { render: () => h('p', 'page') } }],
})

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Kit',
    nav: nav.value,
    bottomNav: [menuItem('Settings', '/settings', navIcons.settings)],
    account: { name: 'jordan' },
    persistSidebar: false,
    phoneTabs: true,
    phoneAction: query.get('action') ? menuItem('New thing', '/things/new', navIcons.add) : undefined,
    phoneTabsMore: 'always',
    moreLabel: moreWords.value ? 'Weitere Seiten' : 'More',
    phoneTabsStyle: query.get('style') === 'docked' ? 'docked' : 'floating',
  }, { default: () => h('p', 'page') }),
}).use(router).mount('#app')

import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { installInputModality, installModalRoutes, modalRoute } from '@inator3000/ui-kit/v2'
// The kit's shared tokens, fonts and base rules, as an application gets them
// from style/core.css; the v2 sheet follows from the components themselves.
import '../src/styles'
import App from './App.vue'

// A router for the examples that link (a Row with `to`); the docs' own pages
// are the hash, so this one keeps its history in memory and goes nowhere.
// `/settings/...` is a modal route: the Settings page's SettingsDialog.
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    modalRoute('/settings/:rest(.*)*', { fallback: '/' }),
    { path: '/:any(.*)*', component: { render: () => null } },
  ],
})
installModalRoutes(router)
// The kit's input modality, as AppScaffold installs it in an application: a
// click, then Shift alone (a shift-click's), lights no focus ring.
installInputModality()

createApp(App).use(router).mount('#app')

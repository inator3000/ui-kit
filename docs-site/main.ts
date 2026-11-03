import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
// The kit's shared tokens, fonts and base rules, as an application gets them
// from style.css; the v2 sheet follows from the components themselves.
import '../src/styles'
import App from './App.vue'

// A router for the examples that link (a Row with `to`); the docs' own pages
// are the hash, so this one keeps its history in memory and goes nowhere.
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
})

createApp(App).use(router).mount('#app')

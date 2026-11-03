import { createApp } from 'vue'
// The kit's shared tokens, fonts and base rules, as an application gets them
// from style.css; the v2 sheet follows from the components themselves.
import '../src/styles'
import App from './App.vue'

createApp(App).mount('#app')

// The v2 sign-in page for v2-auth-layout.test.mjs: SignInPage on a memory
// router over a pretend store that records what it was sent (and refuses
// the password "wrong" as backend-kit does), with an
// AuthBackdrop whose art the test switches (`window.setArt`);
// `window.showForm('up')` shows the SignUpPage in its place.
import { createApp, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError, AuthBackdrop, SignInPage, SignUpPage, Toaster } from '../../dist/v2.js'

window.sent = []
const art = ref('field')
const form = ref('in')
window.setArt = (value) => { art.value = value }
window.showForm = (value) => { form.value = value }

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
void router.push('/login')
window.route = () => router.currentRoute.value.fullPath

const backdrop = () => h(AuthBackdrop, { art: art.value, id: 'backdrop' }, () => h('div', { class: 'art', id: 'art' }))

createApp({
  render: () => [
    h(Toaster),
    form.value === 'up'
      ? h(SignUpPage, {
          key: 'up',
          logoName: 'Test',
          description: 'Start keeping track of your things.',
          register: async (details) => { window.sent.push(details); return true },
        }, { background: backdrop })
      : h(SignInPage, {
          key: 'in',
          logoName: 'Test',
          description: 'Your things are waiting.',
          registerPath: '/register',
          login: async (credentials) => {
            window.sent.push(credentials)
            if (credentials.password !== 'wrong') return true
            const body = { detail: { code: 'invalid_credentials', message: 'Invalid credentials' } }
            throw new ApiError(new Response(JSON.stringify(body), { status: 401 }), 'Invalid credentials', body, 'POST')
          },
        }, { background: backdrop }),
  ],
}).use(router).mount('#app')

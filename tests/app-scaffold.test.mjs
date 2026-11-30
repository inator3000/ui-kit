// AppScaffold owns two things every application wrote around it (kits audit
// 2026-10-12): which menu item the current page selects (X9: a chain of
// route.path.startsWith in nine App.vue files) and what a sign-out does when
// the server cannot confirm it (X2 / E2-P2-1: three applications stayed on a
// shell-less private page with advice to "try again").
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { RouterView, createMemoryHistory, createRouter } = await import('vue-router')
const { default: SignInPage } = await loadModule('/src/components/auth/SignInPage.vue')
const { default: AppScaffold } = await loadModule('/src/components/AppScaffold.vue')
const { menuGroup, menuItem } = await loadModule('/src/components/menuHelper.ts')
const { activeMenuKey } = await loadModule('/src/layout/activeMenuKey.ts')
const { DEFAULT_AUTH_STORE_MESSAGES } = await loadModule('/src/api/auth-store.ts')
// The scaffold and its pages are loaded from the sources: the toast queue
// is the sources' module too.
const { default: Toaster } = await loadModule('/src/v2/components/Toaster.vue')
const { default: AppLayout } = await loadModule('/src/layout/AppLayout.vue')
const { clearToasts, useToast } = await loadModule('/src/v2/toast.ts')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

const Page = { render: () => h('p', { class: 'page' }, 'page') }
const LoginPage = { render: () => h('p', { class: 'login' }, 'login') }

const menu = [
  menuItem('Timeline', '/', null),
  menuItem('Plans', '/rules', null),
  menuGroup('Lists', 'lists', null, [menuItem('Inbox', '/lists/1', null), menuItem('Work', '/lists/12', null)]),
]
const bottomMenu = [menuItem('Settings', '/settings', null), menuItem('Sign out', '__logout', null)]

async function mountScaffold(path, props = {}, loginPage = LoginPage) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', component: loginPage },
      { path: '/:rest(.*)*', component: Page },
    ],
  })
  await router.push(path)
  const state = { authenticated: true }
  const selected = []
  const root = document.createElement('div')
  document.body.append(root)
  const { reactive } = await import('vue')
  const live = reactive(state)
  const app = createApp({
    render: () => h(AppScaffold, {
      authenticated: live.authenticated,
      brandName: 'Testinator',
      menuOptions: menu,
      bottomMenuOptions: bottomMenu,
      menuExpandedKeys: ['lists'],
      'onMenu-select': key => selected.push(key),
      ...props,
    }, {
      default: () => h('main', { class: 'private' }, 'private'),
      public: () => [h('section', { class: 'public' }, router.currentRoute.value.path), h(RouterView)],
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return { router, live, selected }
}

function selectedLabels() {
  return [...document.querySelectorAll('.n-menu-item-content--selected')].map(item => item.textContent.trim())
}

function clickMenu(label) {
  const item = [...document.querySelectorAll('.n-menu-item-content')].find(node => node.textContent.trim() === label)
  assert.ok(item, `menu item ${label}`)
  item.click()
}

test('activeMenuKey picks the longest route key that is the path or a parent of it', () => {
  const both = [menu, bottomMenu]
  assert.equal(activeMenuKey('/', ...both), '/')
  assert.equal(activeMenuKey('/rules/42/edit?tab=1', ...both), '/rules')
  assert.equal(activeMenuKey('/lists/12', ...both), '/lists/12')
  assert.equal(activeMenuKey('/lists/12/tasks/3', ...both), '/lists/12')
  assert.equal(activeMenuKey('/settings#tokens', ...both), '/settings')
  assert.equal(activeMenuKey('/rulesets', [menuItem('Plans', '/rules', null)]), undefined)
  // Mail #80: a '/' key was everybody's parent, so the catch-all not-found
  // page lit up the dashboard. '/' is the home page, not a prefix.
  assert.equal(activeMenuKey('/no/such/page', ...both), undefined)
  assert.equal(activeMenuKey('/lists/123', ...both), undefined, '/lists/12 is not a parent of /lists/123')
})

test('without menuValue the current route selects its menu item', async () => {
  const { router } = await mountScaffold('/lists/12/tasks/3')
  assert.ok(selectedLabels().includes('Work'), selectedLabels().join())
  await router.push('/settings')
  await settle()
  assert.ok(selectedLabels().includes('Settings'), selectedLabels().join())
})

test('menuValue still overrides the route', async () => {
  await mountScaffold('/tasks/9', { menuValue: '/rules' })
  assert.ok(selectedLabels().includes('Plans'), selectedLabels().join())
})

test('without signOut, Sign out is emitted like any other menu key', async () => {
  const { selected } = await mountScaffold('/settings')
  clickMenu('Sign out')
  await settle()
  assert.deepEqual(selected, ['__logout'])
})

test('a confirmed sign-out opens the login page without a notice', async () => {
  let calls = 0
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      calls += 1
      context.live.authenticated = false
    },
  })
  clickMenu('Sign out')
  await settle()
  assert.equal(calls, 1)
  assert.deepEqual(context.selected, [], 'the key is not emitted when AppScaffold signs out')
  assert.equal(context.router.currentRoute.value.path, '/login')
  assert.equal(document.querySelector('.public')?.textContent, '/login')
  assert.equal(document.querySelector('[role="alert"]'), null)
})

test('an unconfirmed sign-out still opens the login page, says so, and can be retried', async () => {
  let fail = true
  let calls = 0
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      calls += 1
      context.live.authenticated = false
      if (fail) throw new Error('503 Service Unavailable')
    },
  })
  clickMenu('Sign out')
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login', 'not left on a private page without its shell')
  const alert = document.querySelector('[role="alert"]')
  assert.ok(alert, 'the failure is shown')
  assert.match(alert.textContent, new RegExp(DEFAULT_AUTH_STORE_MESSAGES.logoutUnavailable.slice(0, 40)))

  fail = false
  const retry = [...alert.querySelectorAll('button')].find(button => button.textContent.trim() === 'Retry sign-out')
  retry.click()
  await settle()
  assert.equal(calls, 2)
  assert.equal(document.querySelector('[role="alert"]'), null, 'gone once the server confirms')
})

// Movie #88: awaiting the server first left the private page mounted without
// a session for as long as an unreachable server took to answer; its requests
// then hit 401, the auth-expiry redirect reloaded the app, and the refresh
// cookie the failed sign-out left valid signed the user back in.
test('sign-out opens the login page before the server has answered', async () => {
  let answer
  const context = await mountScaffold('/settings', {
    signOut: () => {
      context.live.authenticated = false
      return new Promise((resolve, reject) => { answer = { resolve, reject } })
    },
  })
  clickMenu('Sign out')
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login', 'on the login page while the server is silent')
  answer.reject(new Error('network down'))
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login')
  assert.ok(document.querySelector('[role="alert"]'), 'the unconfirmed sign-out is still reported')
})

// A session single sign-on started signs out at the provider too: once the
// server confirmed, the browser leaves for the provider's sign-out page.
async function signOutVisits(answer) {
  const visits = []
  const assign = globalThis.location.assign
  globalThis.location.assign = url => visits.push(url)
  try {
    const context = await mountScaffold('/settings', {
      signOut: async () => {
        context.live.authenticated = false
        return answer()
      },
    })
    clickMenu('Sign out')
    await settle()
    return { visits, path: context.router.currentRoute.value.path }
  } finally {
    globalThis.location.assign = assign
  }
}

test('a confirmed sign-out of a single sign-on session leaves for the provider\'s sign-out page', async () => {
  const page = 'https://idp.test/application/o/app/end-session/?client_id=app'
  const { visits, path } = await signOutVisits(() => ({ providerLogoutUrl: page }))
  assert.equal(path, '/login', 'the login page opened first')
  assert.deepEqual(visits, [page])
  assert.equal(document.querySelector('[role="alert"]'), null)
})

test('a sign-out with no provider page, an unusable one, or no confirmation stays on the login page', async () => {
  const answers = [
    () => undefined,
    () => ({ providerLogoutUrl: null }),
    () => ({ providerLogoutUrl: 'javascript:alert(1)' }),
    () => { throw new Error('503 Service Unavailable') },
  ]
  for (const answer of answers) {
    const { visits, path } = await signOutVisits(answer)
    assert.deepEqual(visits, [])
    assert.equal(path, '/login')
    mounted.unmount()
    mounted = undefined
  }
})

test('a sign-in while the server answers the sign-out is not sent to the provider', async () => {
  const visits = []
  const assign = globalThis.location.assign
  globalThis.location.assign = url => visits.push(url)
  try {
    let answer
    const context = await mountScaffold('/settings', {
      signOut: () => {
        context.live.authenticated = false
        return new Promise(resolve => { answer = resolve })
      },
    })
    clickMenu('Sign out')
    await settle()
    // Someone signs in on the login page before the server has answered.
    context.live.authenticated = true
    answer({ providerLogoutUrl: 'https://idp.test/application/o/app/end-session/' })
    await settle()
    assert.deepEqual(visits, [])
  } finally {
    globalThis.location.assign = assign
  }
})

test('a sign-out that clears the session late still ends on the login page', async () => {
  // An app's beforeLogout hook can keep the session alive past the first
  // navigation; a guard then sends /login back home. The scaffold tries again.
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
      context.live.authenticated = false
    },
  })
  context.router.beforeEach(to => (to.path === '/login' && context.live.authenticated ? '/' : true))
  clickMenu('Sign out')
  await new Promise(resolve => setTimeout(resolve, 60))
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login')
})

test('a sign-out refused while the login page loads is not an unhandled rejection', async () => {
  // Rei #82: the login route is a lazy chunk in most apps; a 502 that came
  // back before it loaded surfaced as "Uncaught (in promise)".
  const unhandled = []
  const onUnhandled = reason => unhandled.push(reason)
  process.on('unhandledRejection', onUnhandled)
  try {
    const context = await mountScaffold('/settings', {
      signOut: async () => {
        context.live.authenticated = false
        throw new Error('502 Bad Gateway')
      },
    })
    context.router.beforeEach(() => new Promise(resolve => setTimeout(() => resolve(true), 20)))
    clickMenu('Sign out')
    await new Promise(resolve => setTimeout(resolve, 80))
    await settle()
    assert.equal(context.router.currentRoute.value.path, '/login')
    assert.ok(document.querySelector('[role="alert"]'))
  } finally {
    process.off('unhandledRejection', onUnhandled)
  }
  assert.deepEqual(unhandled, [])
})

// X7: every application wrote its brand colour into createInatorTheme and
// again into --color-brand; the theme is now the one place.
test('the theme passed to AppScaffold sets the brand colour variables on the document', async () => {
  const { createInatorTheme } = await loadModule('/src/theme.ts')
  const theme = createInatorTheme({ primary: '#d87557', primaryHover: '#e08b70', primaryPressed: '#b85f45' })
  await mountScaffold('/', { themeOverrides: theme })
  const style = document.documentElement.style
  assert.equal(style.getPropertyValue('--color-brand'), '#d87557')
  assert.equal(style.getPropertyValue('--color-brand-hover'), '#e08b70')
  assert.equal(style.getPropertyValue('--color-brand-pressed'), '#b85f45')
  mounted.unmount()
  mounted = undefined
  assert.equal(style.getPropertyValue('--color-brand'), '', 'removed with the scaffold')
})

// Todoinator audit 2 (C-P3-2): offline, the scaffold's notice and the sign-in
// form both said "Local session cleared, but server sign-out could not be
// confirmed…": the auth store's logout keeps that message in `sessionError`,
// which the sign-in page shows when it opens.
function signInWithStore(store) {
  return {
    render: () => h(SignInPage, { logoName: 'Testinator', login: async () => false, sessionError: store.sessionError }),
  }
}

function occurrences(text) {
  return document.body.textContent.split(text).length - 1
}

test('an unconfirmed sign-out is reported once, with its retry, not again in the sign-in form', async () => {
  const { reactive } = await import('vue')
  const message = DEFAULT_AUTH_STORE_MESSAGES.logoutUnavailable
  const store = reactive({ sessionError: null })
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      // As the auth store's logout offline: the session is gone at once and
      // the revocation fails before the login page has opened.
      context.live.authenticated = false
      store.sessionError = message
      throw new TypeError('Failed to fetch')
    },
  }, signInWithStore(store))
  clickMenu('Sign out')
  await settle()

  assert.equal(context.router.currentRoute.value.path, '/login')
  assert.ok(document.querySelector('form'), 'the sign-in form is shown')
  assert.equal(occurrences(message), 1)
  const alert = document.querySelector('[role="alert"]')
  assert.ok([...alert.querySelectorAll('button')].some(node => node.textContent.trim() === 'Retry sign-out'))
})

test('a session error that is not a sign-out is still shown on the sign-in page', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ sessionError: 'The service could not load your session.' })
  await mountScaffold('/login', { authenticated: false }, signInWithStore(store))

  assert.ok(document.querySelector('form'), 'the sign-in form is shown')
  assert.equal(occurrences(store.sessionError), 1)
})

test('after a sign-out and a new sign-in, a later session error shows on the sign-in page again', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ sessionError: null })
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      context.live.authenticated = false
    },
  }, signInWithStore(store))
  clickMenu('Sign out')
  await settle()
  context.live.authenticated = true
  await context.router.push('/settings')
  await settle()

  // The new session ends without a sign-out (a restore the server refused).
  store.sessionError = 'The service could not load your session.'
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()

  assert.equal(occurrences(store.sessionError), 1)
})

// Rei on #166: ten applications render a kit component that toasts
// (CopyButton in a credential bar, BatchActionBar, SignUpPage) and mount no
// Toaster. The scaffold renders one, so they are heard without a change,
// on the public branch too, where the sign-up notice is raised.
const shownToasts = () => [...document.querySelectorAll('.ik-toast')]
  .map(el => ({ text: el.querySelector('.ik-toast__text').textContent, role: el.getAttribute('role') }))

test('a toast raised on the public branch is shown by the scaffold itself, with no Toaster of the app\'s', async () => {
  await mountScaffold('/login', { authenticated: false })
  useToast().warning('Account created. Sign in to continue.')
  await settle()
  assert.deepEqual(shownToasts(), [{ text: 'Account created. Sign in to continue.', role: 'alert' }])
  assert.equal(document.querySelectorAll('.ik-toaster').length, 1)
})

test('a toast raised on the private branch is shown too, and it stands across the branch change', async () => {
  const context = await mountScaffold('/settings')
  useToast().success('Token copied', { duration: 0 })
  await settle()
  assert.deepEqual(shownToasts(), [{ text: 'Token copied', role: 'status' }])
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()
  assert.ok(document.querySelector('.public'), 'on the public branch now')
  assert.deepEqual(shownToasts(), [{ text: 'Token copied', role: 'status' }], 'still standing, in one column')
  assert.equal(document.querySelectorAll('.ik-toaster').length, 1)
})

test('an application that mounts its own Toaster inside the scaffold\'s slot gets one column, not two', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: Page }],
  })
  await router.push('/settings')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(AppScaffold, { authenticated: true, brandName: 'Testinator', menuOptions: menu }, {
      default: () => [h('main', { class: 'private' }, 'private'), h(Toaster)],
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  useToast().success('Logins (2) copied')
  await settle()
  assert.equal(document.querySelectorAll('.ik-toaster').length, 1)
  assert.deepEqual(shownToasts(), [{ text: 'Logins (2) copied', role: 'status' }], 'once')
})

test('AppLayout on its own shows the toasts as well', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: Page }],
  })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(AppLayout, { menuOptions: menu, toastDismissLabel: 'Schließen' }, { default: () => h('main', { class: 'content' }, 'content') }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  useToast().error('Copy failed')
  await settle()
  assert.deepEqual(shownToasts(), [{ text: 'Copy failed', role: 'alert' }])
  assert.equal(document.querySelectorAll('.ik-toaster').length, 1)
  assert.equal(accessibleName(document.querySelector('.ik-toast__close')), 'Schließen', 'the layout\'s own toast-dismiss-label names the ×')
})

// Rei r2 on #166: the scaffold's column is the one that draws, so an
// application's own Toaster cannot name the ×; the scaffold's prop does,
// on both branches.
test('the × on a toast is named by the scaffold\'s toast-dismiss-label, on the private and the public branch', async () => {
  const context = await mountScaffold('/settings', { toastDismissLabel: 'Schließen' })
  useToast().success('Kopiert', { duration: 0 })
  await settle()
  assert.equal(accessibleName(document.querySelector('.ik-toast__close')), 'Schließen')
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()
  assert.equal(accessibleName(document.querySelector('.ik-toast__close')), 'Schließen', 'the same column on the public branch')
})

test('without the prop the × is "Dismiss"; an application\'s own Toaster inside the slot does not rename it', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: Page }],
  })
  await router.push('/settings')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(AppScaffold, { authenticated: true, brandName: 'Testinator', menuOptions: menu }, {
      default: () => [h('main', { class: 'private' }, 'private'), h(Toaster, { dismissLabel: 'Fermer' })],
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  useToast().success('Copié', { duration: 0 })
  await settle()
  assert.equal(document.querySelectorAll('.ik-toast__close').length, 1)
  assert.equal(accessibleName(document.querySelector('.ik-toast__close')), 'Dismiss', 'the scaffold\'s column draws; the slot Toaster\'s prop has no effect')
})

// Rei r3 on #166: the Toaster beside the two branches makes the scaffold's
// root a fragment, which drops the attributes an application puts on it
// (steaminator3000 passes one). They reach the branch root as in 1.26.
test('a class and a data attribute on AppScaffold reach its root, on the private and the public branch', async () => {
  const context = await mountScaffold('/settings', { class: 'app-x', 'data-app': 'steam' })
  assert.equal(document.querySelectorAll('.app-x').length, 1)
  assert.ok(document.querySelector('.app-x').contains(document.querySelector('.private')), 'the private branch root')
  assert.equal(document.querySelector('.app-x').dataset.app, 'steam')
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()
  assert.equal(document.querySelectorAll('.app-x').length, 1)
  assert.ok(document.querySelector('.app-x').contains(document.querySelector('.public')), 'the public branch root')
})

// The v2 AppScaffold is the application's frame: it marks the page the user
// is on, takes them to another one, keeps the public pages free of the frame,
// signs out (and says so once when the server cannot confirm it), shows a
// toast once whoever raised it, and brands the document. The not-found page
// leads home, and the router lifecycle (moved under v2) guards and titles
// the routes as the root's tests define. The phone's drawer and the layout
// are in v2-app-scaffold-browser.test.mjs (a layout engine, a top layer).
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { accessibleName, closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h, reactive } = await import('vue')
const { RouterView, createMemoryHistory, createRouter } = await import('vue-router')
const {
  AppScaffold,
  NotFoundPage,
  SignInPage,
  Toaster,
  clearToasts,
  installInatorRouterLifecycle,
  menuDivider,
  menuGroup,
  menuItem,
  navIcons,
  useToast,
} = await loadModule('/dist/v2.js')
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

const nav = [
  menuItem('Timeline', '/', navIcons.dashboard),
  menuItem('Plans', '/rules'),
  menuDivider(),
  menuGroup('Lists', 'lists', navIcons.tasks, [menuItem('Inbox', '/lists/1', null), menuItem('Work', '/lists/12', null)]),
]
const bottomNav = [menuItem('Settings', '/settings', navIcons.settings), menuItem('Sign out', '__logout', navIcons.logout)]

const SIGN_OUT_MESSAGE = /server sign-out could not be confirmed/

async function mountScaffold(path, props = {}, { loginPage = LoginPage, slot, slots = {} } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', component: loginPage },
      { path: '/:rest(.*)*', component: Page },
    ],
  })
  await router.push(path)
  const live = reactive({ authenticated: true, publicPage: false })
  const selected = []
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(AppScaffold, {
      authenticated: live.authenticated,
      publicPage: live.publicPage,
      brandName: 'Testinator',
      nav,
      bottomNav,
      expanded: ['lists'],
      persistSidebar: false,
      onSelect: key => selected.push(key),
      ...props,
    }, {
      default: slot ?? (() => [h('div', { class: 'private' }, 'private'), h(RouterView)]),
      public: () => [h('section', { class: 'public' }, router.currentRoute.value.path), h(RouterView)],
      ...slots,
    }),
  })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  return { router, live, selected }
}

// A link or a button without aria-label is named by its text (`accessibleName` reads only labels).
const named = element => accessibleName(element) || element.textContent.replace(/\s+/g, ' ').trim()
const navLink = name => [...document.querySelectorAll('nav a')].find(link => named(link) === name)
const navButton = name => [...document.querySelectorAll('nav button')].find(button => named(button) === name)
const currentPages = () => [...document.querySelectorAll('[aria-current="page"]')].map(named)

function click(element, init = {}) {
  assert.ok(element, 'the element is there')
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  element.dispatchEvent(event)
  return event
}

test('the current route\'s entry is the one marked as the current page, its longest parent', async () => {
  const { router } = await mountScaffold('/lists/12/tasks/3')
  assert.deepEqual(currentPages(), ['Work'])
  await router.push('/rules/42/edit')
  await settle()
  assert.deepEqual(currentPages(), ['Plans'])
  await router.push('/settings')
  await settle()
  assert.deepEqual(currentPages(), ['Settings'])
  await router.push('/no/such/page')
  await settle()
  assert.deepEqual(currentPages(), [], 'the home entry is no parent of a page nobody has')
})

test('`current` overrides the route', async () => {
  await mountScaffold('/tasks/9', { current: '/rules' })
  assert.deepEqual(currentPages(), ['Plans'])
})

test('a nav link is a link to its route, and a plain click takes the user there', async () => {
  const { router, selected } = await mountScaffold('/')
  const plans = navLink('Plans')
  assert.equal(plans.getAttribute('href'), '/rules')
  const event = click(plans)
  await settle()
  assert.equal(event.defaultPrevented, true, 'the router navigates, the page is not reloaded')
  assert.equal(router.currentRoute.value.path, '/rules')
  assert.deepEqual(currentPages(), ['Plans'])
  assert.deepEqual(selected, [], 'a route is no action')
})

test('a Ctrl or Cmd click on a nav link is left to the browser (a new tab), the page stays', async () => {
  const { router } = await mountScaffold('/')
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
    const event = click(navLink('Plans'), init)
    await settle()
    assert.equal(event.defaultPrevented, false)
    assert.equal(router.currentRoute.value.path, '/')
  }
})

test('the brand is a link home', async () => {
  const { router } = await mountScaffold('/rules', { brandName: 'Pace' })
  const home = document.querySelector('.ik-app__home')
  assert.match(accessibleName(home), /Paceinator3000.*home/i)
  assert.equal(home.getAttribute('href'), '/')
  click(home)
  await settle()
  assert.equal(router.currentRoute.value.path, '/')
})

test('an action entry is a button reported as `select`; without `signOut` so is Sign out', async () => {
  const { router, selected } = await mountScaffold('/settings')
  click(navButton('Sign out'))
  await settle()
  assert.deepEqual(selected, ['__logout'])
  assert.equal(router.currentRoute.value.path, '/settings')
})

test('a group opens and closes its entries', async () => {
  await mountScaffold('/')
  const lists = navButton('Lists')
  assert.equal(lists.getAttribute('aria-expanded'), 'true', 'open from `expanded`')
  assert.ok(navLink('Inbox'))
  click(lists)
  await settle()
  assert.equal(lists.getAttribute('aria-expanded'), 'false')
  assert.equal(navLink('Inbox'), undefined)
  click(lists)
  await settle()
  assert.ok(navLink('Inbox'))
})

test('the collapsed sidebar keeps every entry named, and its button opens it again', async () => {
  await mountScaffold('/')
  const toggle = [...document.querySelectorAll('button')].find(button => accessibleName(button) === 'Collapse sidebar')
  assert.equal(toggle.getAttribute('aria-expanded'), 'true')
  click(toggle)
  await settle()
  assert.equal(toggle.getAttribute('aria-expanded'), 'false')
  assert.equal(accessibleName(toggle), 'Expand sidebar')
  assert.ok(navLink('Plans'), 'the link is still named by its label')
  // A group's entries have no room there: its header opens the sidebar and the group.
  click(navButton('Lists'))
  await settle()
  assert.equal(accessibleName(toggle), 'Collapse sidebar')
  assert.ok(navLink('Inbox'))
})

test('the collapsed sidebar is remembered across a reload, with an account at its foot as without', async () => {
  const key = 'test:sidebar-collapsed'
  const toggle = () => [...document.querySelectorAll('button')].find(button => /sidebar$/.test(accessibleName(button)))
  for (const props of [{}, { account: { name: 'jordan' } }]) {
    localStorage.removeItem(key)
    const options = { ...props, persistSidebar: true, sidebarStorageKey: key }
    await mountScaffold('/', options)
    click(toggle())
    await settle()
    mounted.unmount()
    await mountScaffold('/', options)
    assert.equal(accessibleName(toggle()), 'Expand sidebar', 'collapsed after the reload')
    assert.equal(toggle().getAttribute('aria-expanded'), 'false')
    click(toggle())
    await settle()
    mounted.unmount()
    await mountScaffold('/', options)
    assert.equal(accessibleName(toggle()), 'Collapse sidebar', 'open after the next')
    mounted.unmount()
    mounted = undefined
  }
  localStorage.removeItem(key)
})

test('the `notice` slot is a line in the sidebar above the account, told when it is collapsed; none without it', async () => {
  const seen = []
  const notice = ({ collapsed, phone }) => {
    seen.push({ collapsed, phone })
    return h('span', { class: 'demo-line' }, collapsed ? 'Demo' : 'Demo · resets hourly')
  }
  await mountScaffold('/', { account: { name: 'jordan' }, persistSidebar: false }, { slots: { notice } })
  const sidebar = document.querySelector('aside')
  const line = sidebar.querySelector('.demo-line')
  assert.ok(line, 'the notice is in the sidebar')
  assert.equal(line.textContent, 'Demo · resets hourly')
  const chip = [...sidebar.querySelectorAll('button')].find(button => button.textContent.includes('jordan'))
  assert.ok(chip, 'the account chip is there')
  assert.ok(line.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING, 'the account comes after the notice')
  assert.ok(sidebar.querySelector('nav').compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING, 'the nav comes before it')
  assert.deepEqual(seen.at(-1), { collapsed: false, phone: false })
  click([...document.querySelectorAll('button')].find(button => accessibleName(button) === 'Collapse sidebar'))
  await settle()
  assert.equal(document.querySelector('aside .demo-line').textContent, 'Demo', 'collapsed: the slot is told so')
  mounted.unmount()

  await mountScaffold('/', { account: { name: 'jordan' }, persistSidebar: false })
  assert.equal(document.querySelector('aside .ik-app__notice'), null, 'no notice without the slot')
})

test('a badge is part of the entry and follows its getter', async () => {
  const progress = reactive({ value: '45%' })
  await mountScaffold('/', {
    nav: [menuItem('Coffee', '/coffee', null, { badge: () => progress.value })],
  })
  const coffee = document.querySelector('nav a[href="/coffee"]')
  assert.match(coffee.textContent, /Coffee\s*45%/)
  progress.value = ''
  await settle()
  assert.equal(coffee.textContent.trim(), 'Coffee', 'nothing shown while it is empty')
})

test('a public page renders without the frame, signed in or not', async () => {
  const { live, router } = await mountScaffold('/login')
  live.authenticated = false
  await settle()
  assert.equal(document.querySelector('.public')?.textContent, '/login')
  assert.equal(document.querySelector('nav'), null, 'no nav')
  assert.equal(document.querySelector('.private'), null)
  live.authenticated = true
  live.publicPage = true
  await settle()
  assert.ok(document.querySelector('.public'))
  assert.equal(document.querySelector('nav'), null)
  live.publicPage = false
  await router.push('/')
  await settle()
  assert.ok(document.querySelector('nav'), 'the frame for a private page')
  assert.ok(document.querySelector('.private'))
})

test('a confirmed sign-out runs the handler and opens the login page without a notice', async () => {
  let calls = 0
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      calls += 1
      context.live.authenticated = false
    },
  })
  click(navButton('Sign out'))
  await settle()
  assert.equal(calls, 1)
  assert.deepEqual(context.selected, [], 'the key is not reported when the scaffold signs out')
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
  click(navButton('Sign out'))
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login')
  const alert = document.querySelector('[role="alert"]')
  assert.match(alert.textContent, SIGN_OUT_MESSAGE)
  fail = false
  click([...alert.querySelectorAll('button')].find(button => button.textContent.trim() === 'Retry sign-out'))
  await settle()
  assert.equal(calls, 2)
  assert.equal(document.querySelector('[role="alert"]'), null, 'gone once the server confirms')
})

test('sign-out opens the login page before the server has answered', async () => {
  let answer
  const context = await mountScaffold('/settings', {
    signOut: () => {
      context.live.authenticated = false
      return new Promise((resolve, reject) => { answer = { resolve, reject } })
    },
  })
  click(navButton('Sign out'))
  await settle()
  assert.equal(context.router.currentRoute.value.path, '/login', 'on the login page while the server is silent')
  answer.reject(new Error('network down'))
  await settle()
  assert.ok(document.querySelector('[role="alert"]'))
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
    click(navButton('Sign out'))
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
    click(navButton('Sign out'))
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

test('after an unconfirmed sign-out the v2 sign-in page shows the report once, the scaffold\'s, with its retry', async () => {
  const message = 'Local session cleared, but server sign-out could not be confirmed. Reloading may restore the session. Retry when connected.'
  const store = reactive({ sessionError: null })
  const SignIn = {
    render: () => h(SignInPage, { logoName: 'Testinator', login: async () => false, sessionError: store.sessionError }),
  }
  const context = await mountScaffold('/settings', {
    signOut: async () => {
      context.live.authenticated = false
      store.sessionError = message
      throw new TypeError('Failed to fetch')
    },
  }, { loginPage: SignIn })
  click(navButton('Sign out'))
  await settle()
  assert.ok(document.querySelector('form'), 'the sign-in form is shown')
  assert.equal(document.body.textContent.split(message).length - 1, 1)
  const alert = document.querySelector('[role="alert"]')
  assert.ok([...alert.querySelectorAll('button')].some(button => button.textContent.trim() === 'Retry sign-out'))
})

const shownToasts = () => [...document.querySelectorAll('.ik-toast')]
  .map(element => ({ text: element.querySelector('.ik-toast__text').textContent, role: element.getAttribute('role') }))

test('a toast raised anywhere shows once, across the branch change, with an application\'s own Toaster in the slot', async () => {
  const context = await mountScaffold('/settings', { toastDismissLabel: 'Schließen' }, {
    slot: () => [h('div', { class: 'private' }, 'private'), h(Toaster, { dismissLabel: 'Fermer' })],
  })
  useToast().success('Token copied', { duration: 0 })
  await settle()
  assert.deepEqual(shownToasts(), [{ text: 'Token copied', role: 'status' }])
  assert.equal(accessibleName(document.querySelector('.ik-toast__close')), 'Schließen', 'the scaffold\'s column draws')
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()
  assert.ok(document.querySelector('.public'))
  assert.deepEqual(shownToasts(), [{ text: 'Token copied', role: 'status' }], 'still once, on the public branch')
})

test('the brand colours are set on the document while the scaffold is there', async () => {
  await mountScaffold('/', { brandColors: { primary: '#d87557', primaryHover: '#e08b70', primaryPressed: '#b85f45' } })
  const style = document.documentElement.style
  assert.equal(style.getPropertyValue('--color-brand'), '#d87557')
  assert.equal(style.getPropertyValue('--color-brand-hover'), '#e08b70')
  assert.equal(style.getPropertyValue('--color-brand-pressed'), '#b85f45')
  mounted.unmount()
  mounted = undefined
  assert.equal(style.getPropertyValue('--color-brand'), '', 'removed with the scaffold')
})

test('a class and a data attribute on the scaffold reach its root, on the private and the public branch', async () => {
  const context = await mountScaffold('/settings', { class: 'app-x', 'data-app': 'thing' })
  assert.equal(document.querySelectorAll('.app-x').length, 1)
  assert.ok(document.querySelector('.app-x').contains(document.querySelector('.private')))
  assert.equal(document.querySelector('.app-x').dataset.app, 'thing')
  context.live.authenticated = false
  await context.router.push('/login')
  await settle()
  assert.equal(document.querySelectorAll('.app-x').length, 1)
  assert.ok(document.querySelector('.app-x').contains(document.querySelector('.public')))
})

test('the not-found page links home and goes back', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => h('p', { class: 'home' }, 'home') } },
      { path: '/:rest(.*)*', component: NotFoundPage },
    ],
  })
  await router.push('/')
  await router.push('/gone')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(RouterView) })
  app.use(router)
  app.mount(root)
  await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
  assert.equal(document.querySelector('h1').textContent.trim(), 'Page not found')
  const home = [...document.querySelectorAll('a')].find(link => link.textContent.trim() === 'Dashboard')
  assert.equal(home.getAttribute('href'), '/')
  click(home)
  await settle()
  assert.equal(router.currentRoute.value.path, '/')
  await router.push('/gone/again')
  await settle()
  click([...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Go back'))
  await new Promise(resolve => setTimeout(resolve, 20))
  await settle()
  assert.equal(router.currentRoute.value.path, '/')
})

test('the router lifecycle from v2 sends a private route to sign-in, a signed-in user home, and titles the page', async () => {
  let guard
  let afterEach
  const router = {
    beforeEach(value) { guard = value; return () => {} },
    afterEach(value) { afterEach = value; return () => {} },
  }
  let authenticated = false
  const titleDocument = { title: '' }
  installInatorRouterLifecycle({
    router,
    bootstrap: async () => {},
    isAuthenticated: () => authenticated,
    appTitle: 'Testinator3000',
    document: titleDocument,
    window: null,
    scrollRestoration: false,
  })
  const privateRoute = { path: '/private', fullPath: '/private?tab=1', meta: { requiresAuth: true, title: 'Private' } }
  assert.deepEqual(await guard(privateRoute), { path: '/login', query: { next: '/private?tab=1' } })
  authenticated = true
  assert.deepEqual(await guard({ path: '/login', fullPath: '/login', meta: { public: true } }), { path: '/' })
  afterEach(privateRoute)
  assert.equal(titleDocument.title, 'Private - Testinator3000')
})

test('a custom brand without a label does not borrow the default wordmark', async () => {
  await mountScaffold('/', {}, { slots: { brand: () => h('span', 'My studio') } })
  assert.equal(accessibleName(document.querySelector('.ik-app__home')), 'Go to home')
})

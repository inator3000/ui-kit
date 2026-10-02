// Mounts kit components in a browser-like document so a test can click,
// type and press keys. Vite compiles the single-file components for the
// client (not for SSR) and happy-dom supplies the document.
import { fileURLToPath } from 'node:url'
import { Window } from 'happy-dom'

const window = new Window({ url: 'http://localhost/' })
// Vue and naive-ui read these globals when their modules are evaluated, so
// they must exist before either is imported.
for (const key of Object.getOwnPropertyNames(window)) {
  if (key in globalThis) continue
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true })
}
globalThis.window = window

const [{ createServer }, { default: vue }] = await Promise.all([
  import('vite'),
  import('@vitejs/plugin-vue'),
])

/** Run a plugin hook as if Vite were serving the file to a browser. */
function forClient(hook) {
  if (!hook) return hook
  const run = typeof hook === 'function' ? hook : hook.handler
  function handler(...args) {
    args[args.length - 1] = { ...args[args.length - 1], ssr: false }
    return run.apply(this, args)
  }
  return typeof hook === 'function' ? handler : { ...hook, handler }
}

const plugin = vue()
const vite = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('../..', import.meta.url)),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'silent',
  plugins: [{ ...plugin, load: forClient(plugin.load), transform: forClient(plugin.transform) }],
  // Node 22 imports the CommonJS entries of naive-ui and vueuc and cannot
  // detect their named exports; let Vite load their ES module builds instead.
  ssr: { noExternal: ['naive-ui', 'vueuc'] },
})

const { createApp, h, nextTick } = await import('vue')

export const loadModule = path => vite.ssrLoadModule(path)

export async function closeDom() {
  await vite.close()
  await window.happyDOM.close()
}

/** Mount `component` with `props` on a fresh node; unmount with `unmount()`. */
export function mount(component, props = {}) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(component, props) })
  app.mount(root)
  return {
    unmount() {
      app.unmount()
      root.remove()
    },
  }
}

/** Let Vue re-render and pending promises (a mocked request) settle. */
export async function settle() {
  for (let i = 0; i < 5; i += 1) {
    await new Promise(resolve => setTimeout(resolve, 0))
    await nextTick()
  }
}

/** The button whose visible text is exactly `label`, inside `scope`. */
export function button(label, scope = document.body) {
  return [...scope.querySelectorAll('button')]
    .find(candidate => candidate.textContent.replace(/\s+/g, ' ').trim() === label)
}

/** The open modal dialog, or undefined. */
export function dialog() {
  return document.querySelector('[role="dialog"]') ?? undefined
}

export function type(input, value) {
  input.value = value
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
}

/** Press Escape in the focused element, as a keyboard does. */
export function pressEscape() {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
}

const NATIVE_FOCUSABLE = 'a[href], button, input, select, textarea'

/**
 * The elements Tab visits inside `scope`, in document order: what a keyboard
 * user lands on, not what carries a label.
 */
export function tabStops(scope = document.body) {
  return [...scope.querySelectorAll(`${NATIVE_FOCUSABLE}, [tabindex]`)].filter((element) => {
    if (element.hasAttribute('disabled')) return false
    const tabindex = element.getAttribute('tabindex')
    if (tabindex !== null) return Number(tabindex) >= 0
    return element.matches(NATIVE_FOCUSABLE)
  })
}

const NAMED_FROM_LABEL = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'METER', 'OUTPUT', 'PROGRESS'])
const NATIVE_ROLE = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])

/**
 * A small accessible-name computation: aria-labelledby, then aria-label, then
 * a `<label>`. aria-label counts only on an element with a role (ARIA forbids
 * naming a generic `<div>`, and screen readers skip it), so a test cannot pass
 * on a label that nobody hears.
 */
export function accessibleName(element) {
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    return labelledBy.split(/\s+/)
      .map(id => document.getElementById(id)?.textContent ?? '')
      .join(' ').replace(/\s+/g, ' ').trim()
  }
  const ariaLabel = element.getAttribute('aria-label')?.trim()
  if (ariaLabel && (element.hasAttribute('role') || NATIVE_ROLE.has(element.tagName))) return ariaLabel
  if (NAMED_FROM_LABEL.has(element.tagName)) {
    const label = (element.id && document.querySelector(`label[for="${element.id}"]`)) || element.closest('label')
    if (label) return label.textContent.replace(/\s+/g, ' ').trim()
  }
  return ''
}

/** Press Enter in the focused element, as a keyboard does. */
export function pressEnter() {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
}

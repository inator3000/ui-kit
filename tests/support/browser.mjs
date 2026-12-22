// Opens a page of the built package in headless Chromium, for the few
// contracts that need a layout engine (what wraps, what is cut off): happy-dom
// in ./dom.mjs has none. Vite bundles a fixture entry together with
// the built entries (dist/v2.js, ...), and the page gets dist/core.css, as an application does.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { build } from 'vite'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../..', import.meta.url))

// CI installs Chromium (see the workflow), so a missing browser fails there.
// Elsewhere the tests are skipped with the reason;
// `npx playwright-core install chromium` or
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH provides one. The full Chromium, not the
// headless shell: the shell sets text about 4% wider than the browser users
// have, so what wraps there is not what wraps for them.
const launch = (args = [], options = {}) => chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  channel: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? undefined : 'chromium',
  args,
  ...options,
})

async function start() {
  try {
    return { browser: await launch() }
  } catch (error) {
    if (process.env.CI) throw error
    return { missing: `no Chromium: ${String(error.message).split('\n')[0]}` }
  }
}

const { browser, missing = false } = await start()

/** False, or why the browser tests cannot run here: pass it as `skip`. */
export const browserUnavailable = missing

// A screen of a fractional scale (Windows at 125%, or a browser zoom) is a
// Chromium started at it: Playwright's `deviceScaleFactor` emulates the
// pixel ratio but lays out as at 1, so it never meets the rounding of font
// metrics to device pixels that such a screen does.
const scaled = new Map()
async function browserAt(scale) {
  if (!scaled.has(scale)) {
    scaled.set(scale, launch([`--force-device-scale-factor=${scale}`, '--window-size=1280,720']))
  }
  return scaled.get(scale)
}

// Headless Chromium hides scrollbars; Windows and most Linux desktops draw
// them 15px wide, taking that much from what scrolls. Started without the
// flag, it does so too.
let classic
const withScrollbars = () => (classic ??= launch([], { ignoreDefaultArgs: ['--hide-scrollbars'] }))

// A device a page's options cannot emulate (a pointer that hovers but is
// coarse: a stylus, a TV remote) is a Chromium started with those input
// types; `launchArgs` on `openPage`, one browser per set of them.
// `launchLocale` (a POSIX locale such as `sv_SE.UTF-8`) starts Chromium in
// that locale: its date and time inputs take their field order from it, not
// from the page's `locale` option or a `lang` attribute. `launchEnv` adds
// variables to Chromium's environment, such as a `FONTCONFIG_FILE` that
// draws text as a desktop does (subpixel, on its LCD's stripes).
const flagged = new Map()
function browserWith(args, posixLocale, extraEnv) {
  const key = `${args.join(' ')}|${posixLocale ?? ''}|${JSON.stringify(extraEnv ?? {})}`
  const locale = posixLocale ? { LANG: posixLocale, LANGUAGE: posixLocale.split('.')[0], LC_ALL: posixLocale } : {}
  const env = posixLocale || extraEnv ? { ...process.env, ...locale, ...extraEnv } : undefined
  if (!flagged.has(key)) flagged.set(key, launch(args, env ? { env } : {}))
  return flagged.get(key)
}

export const closeBrowser = async () => {
  await browser?.close()
  for (const started of scaled.values()) await (await started).close()
  for (const started of flagged.values()) await (await started).close()
  if (classic) await (await classic).close()
}

/**
 * What `read` returns on `page` (given `arg`) once it is `expected`, or its
 * last value after `timeout` ms. For a state the page reaches through its
 * own timers and transitions: a fixed wait from here guesses how long a
 * round trip on a loaded machine takes, this waits as long as it takes, and
 * a state that never comes still returns the wrong value to assert on.
 */
export async function until(page, read, expected, { arg, timeout = 10_000 } = {}) {
  const deadline = Date.now() + timeout
  for (;;) {
    const value = await page.evaluate(read, arg)
    if (isDeepStrictEqual(value, expected) || Date.now() > deadline) return value
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

/**
 * A pause of `ms` for the page's own timers, then until no transition or
 * animation with an end is still running: a loaded machine runs a 150ms
 * fade late, and what is measured mid-way is where it was going from.
 */
export async function settled(page, ms) {
  await page.waitForTimeout(ms)
  await until(page, () => document.getAnimations().some(a => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity), false)
}

/**
 * Runs `fn` with the page's CSS transitions and animations at a hundredth
 * of their speed (the document timeline's playback rate, over CDP), for a
 * test that catches one on its way: at its own 150ms a round trip from here
 * can miss it on a loaded machine, slowed it lasts 15s. Timers in the
 * page's scripts keep their speed. The rate is back to 1 after, and what is
 * still running goes on from where it is.
 */
export async function slowMotion(page, fn) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.01 })
  try {
    return await fn()
  } finally {
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
    await cdp.detach()
  }
}

// One build per fixture entry for the process: a sweep opens the same fixture
// on a page per width, and the bundle is the same each time.
const bundles = new Map()

function bundle(entry) {
  if (!bundles.has(entry)) bundles.set(entry, buildBundle(entry))
  return bundles.get(entry)
}

async function buildBundle(entry) {
  const [{ output }] = await build({
    configFile: false,
    root,
    logLevel: 'silent',
    // The flags an application's production build gets from @vitejs/plugin-vue.
    // Without __VUE_PROD_DEVTOOLS__ vue-router 5 keeps its devtools hook, whose
    // @vue/devtools-kit 8 reads localStorage on load, which about:blank denies.
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    build: {
      write: false,
      minify: false,
      lib: { entry: fileURLToPath(new URL(entry, import.meta.url)), formats: ['iife'], name: 'fixture' },
    },
  })
  return output.find(chunk => chunk.type === 'chunk').code
}

/**
 * Open `entry` (a path relative to this directory) in a new page. `options`
 * go to Playwright's `newPage`, e.g. `{ hasTouch: true, isMobile: true }` for
 * a touch screen, which answers `(hover: none)`.
 */
export async function openPage(entry, options = {}) {
  const script = await bundle(entry)
  const styles = readFileSync(new URL('../../dist/core.css', import.meta.url), 'utf8')
  const { launchArgs, launchLocale, launchEnv, ...pageOptions } = options
  const from = launchArgs || launchLocale || launchEnv ? await browserWith(launchArgs ?? [], launchLocale, launchEnv) : browser
  const page = await from.newPage({ viewport: { width: 1280, height: 720 }, ...pageOptions })
  const errors = []
  page.on('pageerror', error => errors.push(error))
  await page.setContent(`<!doctype html><style>${styles}</style><body style="margin:0"><div id="app"></div>`)
  await page.addScriptTag({ content: script })
  if (errors.length) throw errors[0]
  return page
}

/**
 * A context of the full Chromium started with `launchArgs`, for a test that
 * brings a server and several tabs of its own, and `entry` bundled as a script
 * to serve them.
 */
export async function openContext(entry, launchArgs, options = {}) {
  const [from, script] = await Promise.all([browserWith(launchArgs), bundle(entry)])
  return { context: await from.newContext(options), script }
}

const distFiles = new URL('../../dist/', import.meta.url)
const contentTypes = { css: 'text/css; charset=utf-8', woff2: 'font/woff2' }

/**
 * Open `html` at https://kit.test/, where every other path is served from
 * dist/ as an application serves the package's assets: `<link
 * rel="stylesheet" href="core.css">` then loads the fonts by their relative
 * URLs, which an inline sheet on about:blank cannot. `options.entry` (a
 * path relative to this directory, as for `openPage`) is bundled and run on
 * the page once it has loaded, for a fixture that must measure in the
 * kit's faces. `options.scale` opens it on a screen of that device pixel
 * ratio, 1280×720 CSS px of a real window rather than an emulated viewport.
 */
export async function openDistPage(html, options = {}) {
  const { entry, scale, ...pageOptions } = options
  const page = scale
    ? await (await browserAt(scale)).newPage({ viewport: null, ...pageOptions })
    : await browser.newPage({ viewport: { width: 1280, height: 720 }, ...pageOptions })
  const errors = []
  page.on('pageerror', error => errors.push(error))
  await page.route('https://kit.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice(1)
    if (!path) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    try {
      const body = readFileSync(new URL(path, distFiles))
      return route.fulfill({ contentType: contentTypes[path.split('.').pop()] ?? 'application/octet-stream', body })
    } catch {
      return route.fulfill({ status: 404, body: '' })
    }
  })
  await page.goto('https://kit.test/')
  if (entry) await page.addScriptTag({ content: await bundle(entry) })
  if (errors.length) throw errors[0]
  return page
}

/**
 * Open `entry` (as for `openPage`) at `https://kit.test<path>`, where every
 * path answers with the same page, as an application's server answers its
 * history-router URLs: back, forward and reload work as they do there.
 * `options.scrollbars` draws classic scrollbars, which take width.
 */
export async function openRoutedPage(entry, path = '/', options = {}) {
  const { scrollbars, ...pageOptions } = options
  const script = await bundle(entry)
  const styles = readFileSync(new URL('../../dist/core.css', import.meta.url), 'utf8')
  const html = `<!doctype html><style>${styles}</style><body style="margin:0"><div id="app"></div><script>${script.replaceAll('</script', '<\\/script')}</script>`
  const page = await (scrollbars ? await withScrollbars() : browser).newPage({ viewport: { width: 1280, height: 720 }, ...pageOptions })
  const errors = []
  page.on('pageerror', error => errors.push(error))
  await page.route('https://kit.test/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }))
  await page.goto(`https://kit.test${path}`)
  if (errors.length) throw errors[0]
  page.errors = errors
  return page
}

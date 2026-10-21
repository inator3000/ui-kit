// Opens a page of the built package in headless Chromium, for the few
// contracts that need a layout engine (what wraps, what is cut off): happy-dom
// in ./dom.mjs has none. Vite bundles a fixture entry together with
// dist/index.js, and the page gets dist/index.css, as an application does.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../..', import.meta.url))

// CI installs Chromium (see the workflow), so a missing browser fails there.
// Elsewhere the tests are skipped with the reason;
// `npx playwright-core install chromium` or
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH provides one. The full Chromium, not the
// headless shell: the shell sets text about 4% wider than the browser users
// have, so what wraps there is not what wraps for them.
async function start() {
  try {
    return {
      browser: await chromium.launch({
        executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
        channel: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? undefined : 'chromium',
      }),
    }
  } catch (error) {
    if (process.env.CI) throw error
    return { missing: `no Chromium: ${String(error.message).split('\n')[0]}` }
  }
}

const { browser, missing = false } = await start()

/** False, or why the browser tests cannot run here: pass it as `skip`. */
export const browserUnavailable = missing

export const closeBrowser = async () => { await browser?.close() }

async function bundle(entry) {
  const [{ output }] = await build({
    configFile: false,
    root,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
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
  const styles = readFileSync(new URL('../../dist/index.css', import.meta.url), 'utf8')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...options })
  const errors = []
  page.on('pageerror', error => errors.push(error))
  await page.setContent(`<!doctype html><style>${styles}</style><body style="margin:0"><div id="app"></div>`)
  await page.addScriptTag({ content: script })
  if (errors.length) throw errors[0]
  return page
}

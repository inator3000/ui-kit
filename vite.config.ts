import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

// The measurement explorer's styles are a fifth of the kit stylesheet and
// only two applications use it. Besides the full `index.css`, the build
// writes `core.css` (everything else) and `measurements.css` (only the
// explorer and its event dialog) from two CSS-only passes; see
// scripts/build-css-sheets.mjs.
// The root's two (src/components), not the v2 ones (src/v2/measurements, their own sheet).
const MEASUREMENT_COMPONENTS = /[\\/]src[\\/]components[\\/]Measurement(Explorer|EventModal)\.vue$/
const V2_MEASUREMENT_COMPONENTS = /[\\/]src[\\/]v2[\\/]measurements[\\/][^\\/]+\.vue$/
const MEASUREMENT_ENTRY = 'virtual:inator-measurement-styles'
const MEASUREMENT_STYLES = '\0inator-measurement-styles'
const STUB = '\0inator-stub-component'
const CODES_COMPONENTS = /[\\/]src[\\/]codes[\\/][^\\/]+\.vue$/

/** Replace components that must not contribute CSS to this pass with an empty one. */
function stubComponents(stub: (id: string) => boolean): Plugin {
  return {
    name: 'inator-css-sheet',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      // Vite resolves a library entry against the root first.
      if (source.endsWith(MEASUREMENT_ENTRY)) return MEASUREMENT_STYLES
      if (source.includes('?') || !source.endsWith('.vue')) return null
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
      return resolved && stub(resolved.id) ? STUB : null
    },
    load(id) {
      if (id === STUB) return 'export default {}'
      if (id === MEASUREMENT_STYLES) {
        return [
          `export { default as MeasurementExplorer } from '${resolve(__dirname, 'src/components/MeasurementExplorer.vue')}'`,
          `export { default as MeasurementEventModal } from '${resolve(__dirname, 'src/components/MeasurementEventModal.vue')}'`,
        ].join('\n')
      }
      return null
    },
  }
}

/**
 * `components/Foo.vue` → `components/Foo.component`, its script block
 * `components/Foo.vue?vue&type=script&setup=true&lang` → `components/Foo.script`.
 * A published `Foo.vue.js` is taken for a single-file component by the
 * application's Vue plugin, `?` does not belong in a file name, and a bare
 * `Foo` would clash with `foo.ts` on a case-insensitive file system.
 */
function moduleFileName(name: string): string {
  // A bundled package's modules (lucide's glyph shapes) go under vendor/,
  // not a node_modules/ inside the package.
  const vendored = /^node_modules\/([^/]+)\/dist\/esm\/(.*)$/.exec(name)
  if (vendored) return `vendor/${vendored[1]}/${vendored[2]}`
  const [path, query] = name.split('?', 2)
  if (!path.endsWith('.vue')) return path
  const base = path.slice(0, -'.vue'.length)
  return `${base}.${query ? new URLSearchParams(query).get('type') ?? 'part' : 'component'}`
}

const cssSheets: Record<string, { entry: string, stub: (id: string) => boolean }> = {
  // The full sheet too: with one module per file (below) the library build
  // writes the same rules in another order. This pass keeps index.css
  // byte-identical to the single-module build, so no cascade tie changes.
  'css-index': { entry: resolve(__dirname, 'src/index.ts'), stub: () => false },
  'css-core': { entry: resolve(__dirname, 'src/index.ts'), stub: id => MEASUREMENT_COMPONENTS.test(id) },
  'css-measurements': { entry: MEASUREMENT_ENTRY, stub: id => !MEASUREMENT_COMPONENTS.test(id) },
  // The clean layer's own sheet (src/v2); it is appended to index.css and
  // core.css as well, after the legacy rules, so a legacy composite that
  // takes a v2 primitive is styled in an application that loads only those.
  'css-v2': { entry: resolve(__dirname, 'src/v2/index.ts'), stub: id => V2_MEASUREMENT_COMPONENTS.test(id) },
  // @inator/ui-kit/v2/measurements' own sheet, v2-measurements.css: its
  // components only (the v2 parts they are made of are in v2.css).
  'css-v2-measurements': { entry: resolve(__dirname, 'src/v2/measurements/index.ts'), stub: id => !V2_MEASUREMENT_COMPONENTS.test(id) },
  // @inator/ui-kit/codes' own sheet, codes.css: its components only (the
  // kit's Button and Select it shows are in index.css and v2.css already).
  'css-codes': { entry: resolve(__dirname, 'src/codes/index.ts'), stub: id => !CODES_COMPONENTS.test(id) },
}

export default defineConfig(({ mode }) => {
  const sheet = cssSheets[mode]
  if (sheet) {
    return {
      base: './',
      plugins: [stubComponents(sheet.stub), vue()],
      build: {
        assetsInlineLimit: 0,
        assetsDir: '',
        outDir: `node_modules/.tmp/${mode}`,
        emptyOutDir: true,
        lib: { entry: { [mode]: sheet.entry }, formats: ['es'], fileName: mode, cssFileName: mode },
        rollupOptions: { external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5', 'lean-qr', /^lean-qr\//, 'jsqr'] },
      },
    }
  }
  return {
    // Keep emitted package assets relative to index.css. Consumers can then
    // resolve and fingerprint them through their own bundler/base path.
    base: './',
    plugins: [vue(), dts({ tsconfigPath: './tsconfig.app.json' })],
    build: {
      // Fonts are independently cacheable runtime assets. The default library
      // build inlines small assets into generated JavaScript/CSS.
      assetsInlineLimit: 0,
      // Library CSS and its font assets are all published at dist/. Keeping
      // assetsDir aligned makes the generated stylesheet URLs truly relative
      // instead of escaping one directory above the package.
      assetsDir: '',
      lib: {
        entry: {
          index: resolve(__dirname, 'src/index.ts'),
          v2: resolve(__dirname, 'src/v2/index.ts'),
          'v2-measurements': resolve(__dirname, 'src/v2/measurements/index.ts'),
          api: resolve(__dirname, 'src/api/index.ts'),
          runtime: resolve(__dirname, 'src/runtime/index.ts'),
          vite: resolve(__dirname, 'src/vite/index.ts'),
          'code-editor': resolve(__dirname, 'src/codeEditor/index.ts'),
          'data-format': resolve(__dirname, 'src/dataFormat/index.ts'),
          codes: resolve(__dirname, 'src/codes/index.ts'),
        },
        formats: ['es'],
        fileName: (_format, entryName) => `${entryName}.js`,
        cssFileName: 'index',
      },
      rollupOptions: {
        // CodeMirror stays the application's to bundle, one copy however
        // many modules import it (its state breaks when loaded twice);
        // js-yaml, a dependency, too.
        external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5', /^@codemirror\//, /^@lezer\//, 'lean-qr', /^lean-qr\//, 'jsqr', 'js-yaml'],
        // One module per source file, so an application bundles only the
        // components it imports (with "sideEffects" in package.json) and
        // splits them by route, as it did from the raw sources before.
        output: {
          preserveModules: true,
          preserveModulesRoot: 'src',
          entryFileNames: chunk => `${moduleFileName(chunk.name)}.js`,
        },
      },
    },
  }
})

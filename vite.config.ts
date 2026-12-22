import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

// Besides the library build, CSS-only passes write the stylesheets an
// application imports: core.css (the tokens, fonts and base rules, then
// v2.css), v2.css, v2-measurements.css and codes.css; see
// scripts/build-css-sheets.mjs.
const V2_MEASUREMENT_COMPONENTS = /[\\/]src[\\/]v2[\\/]measurements[\\/][^\\/]+\.vue$/
const STUB = '\0inator-stub-component'
const CODES_COMPONENTS = /[\\/]src[\\/]codes[\\/][^\\/]+\.vue$/

/** Replace components that must not contribute CSS to this pass with an empty one. */
function stubComponents(stub: (id: string) => boolean): Plugin {
  return {
    name: 'inator-css-sheet',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (source.includes('?') || !source.endsWith('.vue')) return null
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
      return resolved && stub(resolved.id) ? STUB : null
    },
    load(id) {
      if (id === STUB) return 'export default {}'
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
  // The tokens, fonts and base rules (src/styles); build-css-sheets.mjs
  // appends v2.css to it, so an application that loads only core.css is
  // styled too.
  'css-core': { entry: resolve(__dirname, 'src/styles/index.ts'), stub: () => false },
  // The v2 components' sheet (src/v2).
  'css-v2': { entry: resolve(__dirname, 'src/v2/index.ts'), stub: id => V2_MEASUREMENT_COMPONENTS.test(id) },
  // @inator3000/ui-kit/v2/measurements' own sheet, v2-measurements.css: its
  // components only (the v2 parts they are made of are in v2.css).
  'css-v2-measurements': { entry: resolve(__dirname, 'src/v2/measurements/index.ts'), stub: id => !V2_MEASUREMENT_COMPONENTS.test(id) },
  // @inator3000/ui-kit/codes' own sheet, codes.css: its components only (the
  // kit's Button and Select it shows are in v2.css already).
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
        rollupOptions: { external: ['vue', 'vue-router', 'lean-qr', /^lean-qr\//, 'jsqr'] },
      },
    }
  }
  return {
    // Keep emitted package assets relative to the stylesheets. Consumers can then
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
          v2: resolve(__dirname, 'src/v2/index.ts'),
          'v2-measurements': resolve(__dirname, 'src/v2/measurements/index.ts'),
          api: resolve(__dirname, 'src/api/index.ts'),
          runtime: resolve(__dirname, 'src/runtime/index.ts'),
          vite: resolve(__dirname, 'src/vite/index.ts'),
          'code-editor': resolve(__dirname, 'src/codeEditor/index.ts'),
          'data-format': resolve(__dirname, 'src/dataFormat/index.ts'),
          codes: resolve(__dirname, 'src/codes/index.ts'),
          'testing-web-locks': resolve(__dirname, 'src/testing/webLocks.ts'),
        },
        formats: ['es'],
        fileName: (_format, entryName) => `${entryName}.js`,
        cssFileName: 'index',
      },
      rollupOptions: {
        // CodeMirror stays the application's to bundle, one copy however
        // many modules import it (its state breaks when loaded twice);
        // js-yaml, a dependency, too.
        external: ['vue', 'vue-router', /^@codemirror\//, /^@lezer\//, 'lean-qr', /^lean-qr\//, 'jsqr', 'js-yaml'],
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

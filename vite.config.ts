import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

// The measurement explorer's styles are a fifth of the kit stylesheet and
// only two applications use it. Besides the full `index.css`, the build
// writes `core.css` (everything else) and `measurements.css` (only the
// explorer and its event dialog) from two CSS-only passes; see
// scripts/build-css-sheets.mjs.
const MEASUREMENT_COMPONENTS = /[\\/]Measurement(Explorer|EventModal)\.vue$/
const MEASUREMENT_ENTRY = 'virtual:inator-measurement-styles'
const MEASUREMENT_STYLES = '\0inator-measurement-styles'
const STUB = '\0inator-stub-component'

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

const cssSheets: Record<string, { entry: string, stub: (id: string) => boolean }> = {
  'css-core': { entry: resolve(__dirname, 'src/index.ts'), stub: id => MEASUREMENT_COMPONENTS.test(id) },
  'css-measurements': { entry: MEASUREMENT_ENTRY, stub: id => !MEASUREMENT_COMPONENTS.test(id) },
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
        rollupOptions: { external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5'] },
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
          api: resolve(__dirname, 'src/api/index.ts'),
          runtime: resolve(__dirname, 'src/runtime/index.ts'),
          vite: resolve(__dirname, 'src/vite/index.ts'),
        },
        formats: ['es'],
        fileName: (_format, entryName) => `${entryName}.js`,
        cssFileName: 'index',
      },
      rollupOptions: {
        external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5'],
      },
    },
  }
})

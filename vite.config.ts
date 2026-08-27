import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

export default defineConfig({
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
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
      cssFileName: 'index',
    },
    rollupOptions: {
      external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5'],
    },
  },
})

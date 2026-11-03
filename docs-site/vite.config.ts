import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// The interactive documentation: a page per component, live examples and
// their source, under any application's brand. It imports the kit from its
// sources, so a change shows at once; `npm run docs:dev`, `npm run docs:build`
// (to dist-docs/, a static site).
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [vue()],
  resolve: {
    alias: {
      '@inator/ui-kit/v2': resolve(__dirname, '../src/v2/index.ts'),
      '@inator/ui-kit': resolve(__dirname, '../src/index.ts'),
    },
  },
  build: {
    outDir: resolve(__dirname, '../dist-docs'),
    emptyOutDir: true,
  },
})

declare module '*.css'
declare module '*.woff2?url' {
  const src: string
  export default src
}
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

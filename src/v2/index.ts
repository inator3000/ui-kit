// The kit's clean layer: components that own their geometry and depend on
// nothing in the legacy root (`src/index.ts`). The root may use these; these
// never use the root (tests/v2-boundary.test.mjs holds the line). Their CSS
// classes are `ik-*`, their tokens `--ik-*` (declared by the component that
// owns them, so they travel with it); the colour tokens (`--color-*`) are the
// kit's shared ones. See docs/v2.md for what has moved and what has not.
export { default as Card } from './components/Card.vue'
export { default as CardHeader } from './components/CardHeader.vue'
export { default as CardContent } from './components/CardContent.vue'
export { default as CardRows } from './components/CardRows.vue'
export { default as CardEmpty } from './components/CardEmpty.vue'
export { default as CardAction } from './components/CardAction.vue'
export { default as Row } from './components/Row.vue'
export { default as RowTile } from './components/RowTile.vue'
export { default as Modal } from './components/Modal.vue'
export type { DiscardPrompt } from './components/Modal.vue'
export { default as ModalFooter } from './components/ModalFooter.vue'
export { default as ConfirmDialog } from './components/ConfirmDialog.vue'
export { default as Button } from './components/Button.vue'
export { default as Field } from './components/Field.vue'
export { default as FormStack } from './components/FormStack.vue'
export { default as FormGrid } from './components/FormGrid.vue'
export { IK_MOBILE_BREAKPOINT } from './constants'
export { useMediaQuery } from './composables/useMediaQuery'

// Moved under src/v2 (`src/v2/runtime/navigation.ts`), one module for both
// layers: the v2 sign-in page resolves `?next=` with it.
export {
  firstQueryValue,
  safeNextPath,
  type QueryValue,
  type SafeNextPathOptions,
} from '../v2/runtime/navigation'

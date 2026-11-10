// Moved to the clean layer (src/v2/composables) with `useScopedLoader`, which
// runs on it; re-exported here, one module.
export {
  useRequestGate,
  type RequestGateOptions,
  type ScopedAbortableRequestGate,
  type ScopedGate,
  type ScopedLatestRequestGate,
} from '../v2/composables/useRequestGate'

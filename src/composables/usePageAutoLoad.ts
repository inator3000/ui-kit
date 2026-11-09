// The composable lives in the clean layer now (src/v2/composables), where
// the v2 `AutoLoadMore` needs it; the root's `AutoLoadMore` and the
// application-facing exports read it from here as before.
export {
  PAGE_AUTO_LOAD_AHEAD_PX,
  usePageAutoLoad,
  type PageAutoLoad,
  type PageAutoLoadOptions,
  type PageAutoLoadPager,
} from '../v2/composables/usePageAutoLoad'

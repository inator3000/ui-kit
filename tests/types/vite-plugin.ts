import type { PluginOption } from 'vite'
import { inatorBundleBudget } from '../../src/vite'

// An application puts the plugin in its Vite config's plugins.
export const plugins: PluginOption[] = [
  inatorBundleBudget({ bundle_budget: { budgets: { largest_initial_chunk_bytes: 500_000 } } }),
]

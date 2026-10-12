/** The parts of `.ci/frontend-tooling.json` the bundle budget reads. */
export interface InatorBundleBudgetConfig {
  bundle_budget?: {
    budgets?: {
      largest_chunk_bytes?: number
      largest_initial_chunk_bytes?: number
    }
  }
}

export interface InatorBundleBudgetOptions {
  /** The chunk limit in bytes; overrides the one in `config`. */
  maxChunkBytes?: number
}

interface BundleChunk {
  type: string
  fileName: string
  code?: string
}

/** A Vite build plugin (typed structurally so the kit needs no Vite types at runtime). */
export interface InatorBundleBudgetPlugin {
  name: string
  apply: 'build'
  generateBundle(
    this: { error(message: string): never },
    options: unknown,
    bundle: Record<string, BundleChunk>,
  ): void
}

const encoder = new TextEncoder()

/**
 * Fail `vite build` when a JavaScript chunk is larger than the limit the
 * ci-kit bundle budget enforces, so the number lives in one place
 * (`.ci/frontend-tooling.json`) and the build says so before CI does:
 *
 *   import tooling from '../.ci/frontend-tooling.json'
 *   import { inatorBundleBudget } from '@inator/ui-kit/vite'
 *   plugins: [vue(), inatorBundleBudget(tooling)]
 *
 * The limit is `largest_chunk_bytes`, or `largest_initial_chunk_bytes` when
 * there is none, applied to every chunk (lazy views too).
 * The other budgets (totals, gzip, request count) stay with the CI gate.
 */
export function inatorBundleBudget(
  config: InatorBundleBudgetConfig = {},
  options: InatorBundleBudgetOptions = {},
): InatorBundleBudgetPlugin {
  const budgets = config.bundle_budget?.budgets ?? {}
  const limit = options.maxChunkBytes ?? budgets.largest_chunk_bytes ?? budgets.largest_initial_chunk_bytes
  if (!Number.isSafeInteger(limit) || (limit as number) <= 0) {
    throw new TypeError(
      'inatorBundleBudget needs bundle_budget.budgets.largest_chunk_bytes or largest_initial_chunk_bytes '
      + 'from .ci/frontend-tooling.json, or maxChunkBytes',
    )
  }
  const maxChunkBytes = limit as number
  return {
    name: 'inator-bundle-budget',
    apply: 'build',
    generateBundle(_options, bundle) {
      const oversized: string[] = []
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk' || output.code === undefined) continue
        const bytes = encoder.encode(output.code).length
        if (bytes > maxChunkBytes) oversized.push(`${output.fileName}: ${bytes} bytes`)
      }
      if (oversized.length) {
        this.error(`JavaScript chunk budget of ${maxChunkBytes} bytes exceeded: ${oversized.join(', ')}`)
      }
    },
  }
}

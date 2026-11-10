export interface LatestRequestToken {
  isCurrent(): boolean
}

export interface LatestRequestGate {
  start(): LatestRequestToken
  invalidate(): void
}

export function createLatestRequestGate(): LatestRequestGate {
  let generation = 0

  return {
    start() {
      const requestGeneration = ++generation
      return {
        isCurrent: () => requestGeneration === generation,
      }
    },
    invalidate() {
      generation += 1
    },
  }
}

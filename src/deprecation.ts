const warned = new Set<string>()

/**
 * Warn once per page load that a public name is going away. No application
 * uses the deprecated names, so the warning reaches only a new adopter.
 */
export function warnDeprecated(name: string, advice: string): void {
  if (warned.has(name)) return
  warned.add(name)
  console.warn(
    `[inator-ui-kit] ${name} is deprecated and will be removed in 0.11.0: ${advice}`,
  )
}

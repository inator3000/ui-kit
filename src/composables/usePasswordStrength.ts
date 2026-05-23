import { computed, type Ref } from 'vue'

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  color: string
}

/**
 * Reactive password-strength scorer.
 * 5 buckets: too short → okay → good → strong → great.
 * Plug your own scoring rules if you have policy requirements.
 */
export function usePasswordStrength(password: Ref<string>) {
  return computed<PasswordStrength | null>(() => {
    const pw = password.value
    if (!pw) return null

    let score = 0
    if (pw.length >= 6) score++
    if (pw.length >= 10) score++
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
    if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++

    const LABELS = ['too short', 'okay', 'good', 'strong', 'great']
    const COLORS = [
      'var(--ak-danger)',
      'var(--ak-warn)',
      'var(--ak-brand)',
      'var(--ak-success)',
      'var(--ak-success)',
    ]
    return {
      score: score as PasswordStrength['score'],
      label: LABELS[score],
      color: COLORS[score],
    }
  })
}

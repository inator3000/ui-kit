import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'

/** The kit's tone for a strength: the meter's bar and its word. */
export type PasswordStrengthTone = 'danger' | 'warning' | 'brand' | 'success'

export interface PasswordStrength {
  /** 0 (too short) to 4 (great). */
  score: 0 | 1 | 2 | 3 | 4
  label: 'too short' | 'okay' | 'good' | 'strong' | 'great'
  tone: PasswordStrengthTone
}

/** The sign-up form's shortest password; below it the strength is "too short". */
export const PASSWORD_MIN_LENGTH = 6

const LABELS = ['too short', 'okay', 'good', 'strong', 'great'] as const
const TONES: readonly PasswordStrengthTone[] = ['danger', 'warning', 'brand', 'success', 'success']

/**
 * How strong a password is, in five steps: a point for 6 characters, one
 * for 10, one for upper and lower case, one for a digit or a symbol. A
 * password shorter than `PASSWORD_MIN_LENGTH` is "too short" whatever else
 * it has, since the form refuses it (the root's scorer called "Ab1" good).
 * `null` for an empty password.
 */
export function passwordStrength(password: string): PasswordStrength | null {
  if (!password) return null
  let score = 0
  if (password.length >= PASSWORD_MIN_LENGTH) {
    score = 1
    if (password.length >= 10) score++
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++
    if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score++
  }
  return { score: score as PasswordStrength['score'], label: LABELS[score], tone: TONES[score] }
}

/** `passwordStrength` of a ref or getter, kept current. */
export function usePasswordStrength(password: MaybeRefOrGetter<string>): ComputedRef<PasswordStrength | null> {
  return computed(() => passwordStrength(toValue(password)))
}

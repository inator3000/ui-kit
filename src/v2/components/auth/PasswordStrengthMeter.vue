<template>
  <div
    v-if="strength"
    class="ik-strength"
    :class="`ik-strength--${strength.tone}`"
    role="meter"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="4"
    :aria-valuenow="strength.score"
    :aria-valuetext="strength.label"
  >
    <span class="ik-strength__rail"><span class="ik-strength__bar" :style="{ width: `${strength.score * 25}%` }" /></span>
    <span class="ik-strength__word">{{ strength.label }}</span>
  </div>
</template>

<script setup lang="ts">
// How strong a password is, under its field: a 3px rail with the bar a
// quarter longer for each point of `passwordStrength` (none for "too
// short") and the word after it (12px monospace bold on a 19.2px line, as
// the root's), both in the step's tone: danger, warning, the brand,
// success. 8px between them. A `meter`
// named `label` ("Password strength"), its value the score of 4 and the
// word its text. Nothing for an empty password.
import { computed } from 'vue'
import { passwordStrength } from '../../composables/usePasswordStrength'
import '../../styles/tokens.css'

const props = withDefaults(defineProps<{
  password: string
  label?: string
}>(), {
  label: 'Password strength',
})

const strength = computed(() => passwordStrength(props.password))
</script>

<style>
.ik-strength {
  --ik-strength-tone: var(--color-brand, var(--color-text-muted));
  display: flex;
  align-items: center;
  gap: 8px;
}

.ik-strength--danger { --ik-strength-tone: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }
.ik-strength--warning { --ik-strength-tone: var(--color-warning, var(--ik-tone-warning-fallback)); }
.ik-strength--success { --ik-strength-tone: var(--color-success, var(--ik-tone-success-fallback)); }

.ik-strength__rail {
  flex: 1;
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, .06);
}

.ik-strength__bar {
  display: block;
  height: 100%;
  background: var(--ik-strength-tone);
  transition: width .2s, background-color .2s;
}

.ik-strength__word {
  color: var(--ik-strength-tone);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .4px;
  line-height: 1.6;
}

@media (prefers-reduced-motion: reduce) {
  .ik-strength__bar { transition: none; }
}
</style>

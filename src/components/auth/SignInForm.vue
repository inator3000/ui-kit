<!--
  SignInForm.vue — username + password sign-in form.

  props:
    loading      boolean         — disables submit + shows "Signing in…"
    error        string | null   — error code/message (see Errors below)
    showForgot   boolean = true  — render "forgot?" action on password
    submitLabel  string  = 'Sign in'

  emits:
    submit  ({ username, password })
    forgot  ()

  Errors:
    'wrong-password'        → pink underline on password, helpful copy
    'unknown-user'          → pink underline on username
    any other string        → generic error block above submit button
-->
<template>
  <form class="ak-form" @submit.prevent="onSubmit">
    <FloatingField
      v-model="username"
      label="Username"
      autocomplete="username"
      auto-focus
      :invalid="error === 'unknown-user'"
      :error="error === 'unknown-user' ? 'No account with that username.' : undefined"
    />

    <FloatingField
      v-model="password"
      label="Password"
      type="password"
      autocomplete="current-password"
      :invalid="error === 'wrong-password'"
      :error="error === 'wrong-password' ? 'Wrong password. Try again or use an invite to reset.' : undefined"
      :action="showForgot ? { label: 'forgot?', onClick: () => $emit('forgot') } : undefined"
    />

    <div v-if="genericError" class="ak-generic-error">{{ genericError }}</div>

    <button
      type="submit"
      class="ak-primary"
      :disabled="!canSubmit || loading"
    >
      {{ loading ? 'Signing in…' : submitLabel }}
    </button>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import FloatingField from './FloatingField.vue'

const props = withDefaults(defineProps<{
  loading?:     boolean
  error?:       string | null
  showForgot?:  boolean
  submitLabel?: string
}>(), {
  loading:     false,
  error:       null,
  showForgot:  true,
  submitLabel: 'Sign in',
})

const emit = defineEmits<{
  (e: 'submit', payload: { username: string; password: string }): void
  (e: 'forgot'): void
}>()

const username = ref('')
const password = ref('')

const canSubmit = computed(() => !!username.value && !!password.value)

const FIELD_ERRORS = ['wrong-password', 'unknown-user']
const genericError = computed(() =>
  props.error && !FIELD_ERRORS.includes(props.error) ? props.error : null
)

function onSubmit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { username: username.value, password: password.value })
}
</script>

<style scoped>
.ak-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ak-primary {
  width: 100%;
  padding: 11px 14px;
  border-radius: 8px;
  background: var(--color-brand, #fbbf24);
  color: var(--color-brand-fg, #1a1207);
  border: none;
  font-weight: 700;
  font-size: 13.5px;
  cursor: pointer;
  font-family: 'Inter', system-ui, sans-serif;
  transition: background .15s;
}
.ak-primary:hover:not(:disabled) {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}
.ak-primary:disabled {
  background: #3b3a36;
  color: #7a7a7a;
  cursor: not-allowed;
}
.ak-generic-error {
  font-size: 12px;
  color: #ff8fa1;
  background: color-mix(in oklab, #ff8fa1, transparent 88%);
  border: 1px solid color-mix(in oklab, #ff8fa1, transparent 70%);
  border-radius: 7px;
  padding: 9px 11px;
  display: flex;
  align-items: center;
  gap: 7px;
}
.ak-generic-error::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: #ff8fa1;
  display: inline-block;
  flex-shrink: 0;
}
</style>

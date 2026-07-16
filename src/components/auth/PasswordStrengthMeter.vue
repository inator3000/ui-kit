<!--
  PasswordStrengthMeter.vue — small 3px bar + mono label below a password field.

  props:
    password: string — typically v-model'd in the parent

  Renders nothing if password is empty.
-->
<template>
  <div v-if="strength" class="ak-strength">
    <div class="ak-strength-bar">
      <div
        class="ak-strength-bar-fill"
        :style="{ width: ((strength.score / 4) * 100) + '%', background: strength.color }"
      />
    </div>
    <span class="ak-strength-label" :style="{ color: strength.color }">
      {{ strength.label }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { toRef } from 'vue'
import { usePasswordStrength } from '../../composables/usePasswordStrength'

const props = defineProps<{ password: string }>()
const strength = usePasswordStrength(toRef(props, 'password'))
</script>

<style scoped>
.ak-strength {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.ak-strength-bar {
  flex: 1;
  height: 3px;
  border-radius: 9999px;
  background: rgba(255,255,255,.06);
  overflow: hidden;
}
.ak-strength-bar-fill {
  height: 100%;
  transition: width .2s, background .2s;
}
.ak-strength-label {
  font-family: 'JetBrains Mono', 'Courier New', monospace;
  font-size: var(--inator-font-caption);
  font-weight: 600;
  letter-spacing: .4px;
}
</style>

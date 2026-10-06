<script setup lang="ts">
withDefaults(defineProps<{
  ariaLabel?: string
  trailingLabel?: string
}>(), {
  ariaLabel: 'Credentials',
  trailingLabel: '',
})
</script>

<template>
  <section class="inator-credential-bar" role="group" :aria-label="ariaLabel">
    <div class="inator-credential-bar__items">
      <slot />
    </div>
    <div
      v-if="trailingLabel || $slots.trailing"
      class="inator-credential-bar__trailing"
      :class="{ 'inator-credential-bar__trailing--labelled': trailingLabel }"
    >
      <template v-if="trailingLabel">
        <span class="inator-credential-bar__label">{{ trailingLabel }}:</span>
        <div v-if="$slots.trailing" class="inator-credential-bar__trailing-content">
          <slot name="trailing" />
        </div>
      </template>
      <slot v-else name="trailing" />
    </div>
  </section>
</template>

<style>
.inator-credential-bar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 8px 12px;
  border: 1px solid #333;
  border-radius: 6px;
  background: rgba(255, 255, 255, .02);
}

.inator-credential-bar__items,
.inator-credential-bar__trailing,
.inator-credential-bar__trailing-content {
  display: flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.inator-credential-bar__items {
  flex: 1 1 auto;
}

.inator-credential-bar__trailing {
  flex: 0 1 auto;
}

/* The trailing label stays beside what it names: the content wraps inside
   its own box, next to the label, instead of leaving the label behind. */
.inator-credential-bar__trailing--labelled {
  flex-wrap: nowrap;
}

.inator-credential-bar__label {
  color: #999;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.5;
  white-space: nowrap;
}
</style>

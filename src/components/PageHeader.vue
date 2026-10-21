<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  collapseActionsOnMobile?: boolean
}>(), {
  title: '',
  subtitle: '',
  eyebrow: '',
  collapseActionsOnMobile: false,
})
</script>

<template>
  <header
    class="ak-page-header"
    :class="{
      'ak-page-header--has-mobile-actions': $slots['mobile-actions'],
      'ak-page-header--collapse-actions-mobile': collapseActionsOnMobile,
    }"
  >
    <div class="ak-page-header__copy">
      <div v-if="eyebrow" class="ak-page-header__eyebrow">{{ eyebrow }}</div>
      <div class="ak-page-header__title-row">
        <h1 class="ak-page-header__title">
          <slot name="title">{{ title }}</slot>
        </h1>
        <div v-if="$slots['mobile-actions']" class="ak-page-header__mobile-actions">
          <slot name="mobile-actions" />
        </div>
      </div>
      <p v-if="subtitle.trim() || $slots.subtitle" class="ak-page-header__subtitle">
        <slot name="subtitle">{{ subtitle }}</slot>
      </p>
      <div v-if="$slots.meta" class="ak-page-header__meta">
        <slot name="meta" />
      </div>
    </div>
    <div v-if="$slots.actions || $slots.default" class="ak-page-header__actions">
      <slot name="actions"><slot /></slot>
    </div>
  </header>
</template>

<style scoped>
.ak-page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  min-width: 0;
}

.ak-page-header__copy {
  position: relative;
  min-width: 0;
  min-height: var(--inator-page-header-min-height, 56.7px);
  padding-left: 14px;
}

.ak-page-header__copy::before {
  content: '';
  position: absolute;
  top: 1px;
  left: 0;
  width: 3px;
  height: 30px;
  border-radius: 999px;
  background: var(--color-brand, var(--inator-color-text-muted));
}

.ak-page-header__eyebrow {
  margin-bottom: 6px;
  color: var(--color-brand, var(--inator-color-text-muted));
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 700;
  line-height: 1;
  letter-spacing: .14em;
  text-transform: uppercase;
}

.ak-page-header__title {
  /* Shrinks beside the mobile actions even when a part of it may not wrap
     (DashboardHeader's one-line login). */
  min-width: 0;
  margin: 0;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-page-title);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: 0;
  /* A login or e-mail used as the title has no break point; wrap it anywhere
     rather than cut it off on a phone. */
  overflow-wrap: anywhere;
}

.ak-page-header__title-row {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ak-page-header__mobile-actions {
  display: none;
  flex: none;
}

.ak-page-header__subtitle {
  max-width: 680px;
  margin: 7px 0 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-control);
  line-height: 1.55;
}

.ak-page-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-top: 8px;
}

.ak-page-header__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 767px) {
  .ak-page-header {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .ak-page-header__copy {
    min-height: 0;
  }

  .ak-page-header__actions {
    justify-content: flex-start;
  }

  .ak-page-header--has-mobile-actions {
    gap: 0;
  }

  .ak-page-header--has-mobile-actions .ak-page-header__actions {
    display: none;
  }

  .ak-page-header--collapse-actions-mobile .ak-page-header__actions {
    display: none;
  }

  /* Several phone actions (a sort chip and a ⋮ menu) keep the desktop row's 8 px apart. */
  .ak-page-header__mobile-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>

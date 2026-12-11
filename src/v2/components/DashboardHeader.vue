<template>
  <PageHeader class="ik-dashboard-header">
    <template #title>
      {{ greeting }}<template v-if="name">, <span class="ik-dashboard-header__name" :title="name">{{ name }}</span></template>
    </template>
    <template #description>
      <slot name="description"><span class="ik-dashboard-header__date">{{ dateLabel }}</span></slot>
    </template>
    <template v-if="$slots.meta" #meta>
      <slot name="meta" />
    </template>
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>
  </PageHeader>
</template>

<script setup lang="ts">
// The dashboard's header: a `PageHeader` whose title is the greeting for
// the hour and the login ("Good afternoon, jordan"), whose description is
// the day ("Sat, October 24, 2026 · week 43", in the kit's monospace with
// even digits), kept current by the minute. The login is in the brand
// colour and stays on one line: a long one ends in "…" (the whole of it is
// its tooltip) instead of taking more lines of a phone's header than the
// page has. `#meta` and `#actions` are the `PageHeader`'s; `#description`
// replaces the date for an application that writes the day its own way (the
// root followed the application's date-format setting; here the date is
// `locale`'s long form). The root's `range` and `rangeLabel` (a
// `RangePicker`: segments on a desktop, a chip opening a sheet on a phone)
// are not ported: a dashboard's range is a `SegmentedPicker` the page binds
// in `#actions`, which drops under the greeting on a phone; v2 has no chip
// and sheet yet.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PageHeader from './PageHeader.vue'
import { dashboardDateLabel, dashboardGreeting } from './dashboardHeader'

const props = withDefaults(defineProps<{
  /** The login after the greeting; none for the greeting alone. */
  username?: string | null
  /** The date's language and order; the browser's `Intl` formats it. */
  locale?: string
}>(), {
  username: '',
  locale: 'en-US',
})

defineSlots<{
  /** The day written another way, in the date's place. */
  description?(): unknown
  /** Chips, a state: a wrapping row under the date. */
  meta?(): unknown
  /** What the dashboard can do: a `PageAction`, a `SegmentedPicker` for its range. */
  actions?(): unknown
}>()

// The greeting changes on the hour and the date at midnight: a look at the
// clock each minute is soon enough, and one timer per header is cheap.
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => { now.value = Date.now() }, 60_000)
})
onBeforeUnmount(() => { if (timer) clearInterval(timer) })

const name = computed(() => props.username?.trim() ?? '')
const greeting = computed(() => dashboardGreeting(now.value))
const dateLabel = computed(() => dashboardDateLabel(now.value, props.locale))
</script>

<style>
/* One line, cut with "…": the title wraps anywhere, but a login wrapped over
   three lines is not a greeting. */
.ik-dashboard-header__name {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  color: var(--color-brand, var(--color-text-muted));
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: top;
}

.ik-dashboard-header__date {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-variant-numeric: tabular-nums;
}
</style>

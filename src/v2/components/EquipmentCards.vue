<template>
  <div class="ik-equipment-cards">
    <Card
      v-for="item in equipment"
      :key="item.id"
      as="article"
      class="ik-equipment-card"
      :class="{ 'ik-equipment-card--error': item.state.health === 'error' }"
      :data-equipment-id="item.id"
    >
      <div class="ik-equipment-card__header">
        <span class="ik-equipment-card__icon" aria-hidden="true">
          <slot name="icon" :item="item"><component :is="equipmentGlyph(item.kind)" /></slot>
        </span>
        <div class="ik-equipment-card__copy">
          <div class="ik-equipment-card__name" :title="item.name">{{ item.name }}</div>
          <div class="ik-equipment-card__meta">{{ metaOf(item) }}</div>
        </div>
        <EquipmentStatus class="ik-equipment-card__status" :state="item.state" />
      </div>
      <div class="ik-equipment-card__footer">
        <div class="ik-equipment-card__capabilities">
          <span v-for="capability in item.capabilities" :key="capability" class="ik-equipment-card__chip">
            {{ capabilityLabel(capability) }}
          </span>
          <slot name="chips" :item="item" />
        </div>
        <div class="ik-equipment-card__actions">
          <CardAction
            v-if="!hasDiagnostics || hasDiagnostics(item)"
            :label="`View ${item.name} diagnostics`"
            @click="emit('diagnostics', item)"
          >
            <EquipmentPulseGlyph />
          </CardAction>
          <CardAction
            v-if="item.can_test && !readonly"
            :label="testing[item.id] ? 'Testing connection…' : 'Test connection'"
            :disabled="testing[item.id]"
            :aria-busy="testing[item.id] || undefined"
            :class="{ 'ik-equipment-card__testing': testing[item.id] }"
            @click="emit('test', item)"
          >
            <EquipmentRefreshGlyph />
          </CardAction>
          <CardAction v-if="!readonly" label="Configure" :disabled="!item.provider_available" @click="emit('configure', item)">
            <EquipmentSettingsGlyph />
          </CardAction>
          <CardAction v-if="!readonly" label="Delete" class="ik-equipment-card__delete" @click="emit('remove', item)">
            <EquipmentTrashGlyph />
          </CardAction>
        </div>
      </div>
      <div v-if="item.notes" class="ik-equipment-card__notice">{{ item.notes }}</div>
      <div
        v-if="item.state.detail"
        class="ik-equipment-card__notice"
        :class="{ 'ik-equipment-card__notice--error': item.state.health === 'error' }"
      >
        {{ item.state.detail }}
      </div>
      <slot name="extra" :item="item" />
    </Card>
  </div>
</template>

<script setup lang="ts">
// The Equipment page's cards, two to a row on a wide screen: per device an
// icon tile (the provider's kind), the name, a meta line (the provider and
// the kind), the live state as a chip; its capabilities as chips and its
// actions (diagnostics, test connection, configure, delete) at the bottom;
// its notes and the state's detail under them (red when the state is an
// error). The actions are buttons with names; the page decides what each
// does. `chips` and `extra` slots add an application's own (a battery
// level, a runtime error line).
import Card from './Card.vue'
import CardAction from './CardAction.vue'
import EquipmentStatus from './EquipmentStatus.vue'
import { capabilityLabel } from '../equipment/form'
import {
  EquipmentPulseGlyph,
  EquipmentRefreshGlyph,
  EquipmentSettingsGlyph,
  EquipmentTrashGlyph,
  equipmentGlyph,
} from '../equipment/icons'
import type { Equipment, EquipmentId } from '../equipment/types'

const props = withDefaults(defineProps<{
  equipment: Equipment[]
  /** Equipment whose connection test is running. */
  testing?: Record<EquipmentId, boolean>
  /** The meta line under a name; the provider and the kind by default. */
  meta?: (item: Equipment) => string
  /** False for equipment without a diagnostics view (a gateway): no diagnostics action. */
  hasDiagnostics?: (item: Equipment) => boolean
  /** Only to look at: no test, configure or delete action. */
  readonly?: boolean
}>(), {
  testing: () => ({}),
  meta: undefined,
  hasDiagnostics: undefined,
  readonly: false,
})

const emit = defineEmits<{
  diagnostics: [item: Equipment]
  test: [item: Equipment]
  configure: [item: Equipment]
  remove: [item: Equipment]
}>()

function metaOf(item: Equipment): string {
  if (props.meta) return props.meta(item)
  const parts = [item.provider_label ?? item.provider_id]
  if (item.kind && item.kind.toLowerCase() !== parts[0]?.toLowerCase()) parts.push(item.kind)
  if (!item.provider_available) parts.push('provider not installed')
  return parts.join(' · ')
}
</script>

<style>
.ik-equipment-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr));
  align-items: stretch;
  gap: 12px;
}

.ik-equipment-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  height: 100%;
  box-sizing: border-box;
  padding: 16px;
}

.ik-equipment-card--error {
  border-color: color-mix(in srgb, var(--color-danger) 30%, var(--color-border));
}

.ik-equipment-card__header {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.ik-equipment-card__icon {
  display: grid;
  width: 38px;
  height: 38px;
  box-sizing: border-box;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
}

.ik-equipment-card__icon svg {
  width: 20px;
  height: 20px;
}

.ik-equipment-card__copy {
  min-width: 0;
}

.ik-equipment-card__name {
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-equipment-card__meta {
  margin-top: 4px;
  overflow: hidden;
  color: var(--color-text-dim, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.45;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-equipment-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  margin-top: auto;
}

.ik-equipment-card__capabilities {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.ik-equipment-card__chip {
  padding: 1px 8px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;
}

.ik-equipment-card__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-equipment-card__delete:hover:not(:disabled) {
    color: var(--color-danger);
  }
}

.ik-equipment-card__testing svg {
  animation: ik-equipment-spin 900ms linear infinite;
}

@keyframes ik-equipment-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .ik-equipment-card__testing svg { animation: none; }
}

.ik-equipment-card__notice {
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.45;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-equipment-card__notice--error {
  color: var(--color-danger);
}

@media (max-width: 767px) {
  .ik-equipment-cards {
    grid-auto-rows: 1fr;
    gap: 10px;
  }

  .ik-equipment-card {
    gap: 10px;
    min-height: 126px;
    padding: 12px;
  }

  .ik-equipment-card__header {
    grid-template-columns: 36px minmax(0, 1fr) auto;
    align-items: start;
    gap: 10px;
  }

  .ik-equipment-card__icon {
    width: 36px;
    height: 36px;
  }

  .ik-equipment-card__name,
  .ik-equipment-card__meta {
    display: -webkit-box;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .ik-equipment-card__capabilities {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
}
</style>

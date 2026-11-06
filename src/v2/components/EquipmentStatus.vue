<template>
  <span
    class="ik-equipment-status"
    :class="`ik-equipment-status--${tone}`"
    :title="state.stale ? 'Not updated within the device’s freshness window' : undefined"
  >
    <span class="ik-equipment-status__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<script setup lang="ts">
// A device's state as a chip: a dot and the state's word, coloured by its
// health (ok green, warning amber, error red, unknown grey). A state older
// than the provider's freshness window says so: "online · stale", amber.
import { computed } from 'vue'
import { equipmentTone } from '../equipment/form'
import type { EquipmentState } from '../equipment/types'

const props = defineProps<{ state: Pick<EquipmentState, 'status' | 'health' | 'stale'> }>()

const tone = computed(() => equipmentTone(props.state))
const label = computed(() => (props.state.stale ? `${props.state.status} · stale` : props.state.status))
</script>

<style>
.ik-equipment-status {
  --ik-equipment-status-color: var(--color-text-muted);
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 2px 9px 2px 8px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--ik-equipment-status-color) 28%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ik-equipment-status-color) 10%, transparent);
  color: var(--ik-equipment-status-color);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-equipment-status--success { --ik-equipment-status-color: var(--color-success); }
.ik-equipment-status--warning { --ik-equipment-status-color: var(--color-warning); }
.ik-equipment-status--danger { --ik-equipment-status-color: var(--color-danger); }

.ik-equipment-status__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
</style>

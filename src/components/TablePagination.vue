<script setup lang="ts">
import { computed, watch } from 'vue'
import { ChevronDownOutline } from '@vicons/ionicons5'
import { NDropdown, NIcon, NPagination, type DropdownOption } from 'naive-ui'
import SoftButton from './SoftButton.vue'

const props = withDefaults(defineProps<{
  total: number
  pageSizes?: number[]
}>(), {
  pageSizes: () => [10, 50, 100],
})

const page = defineModel<number>('page', { default: 1 })
const pageSize = defineModel<number>('pageSize', { default: 10 })

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / pageSize.value)))
const options = computed<DropdownOption[]>(() => props.pageSizes.map(size => ({
  key: size,
  label: `${size} / page`,
})))

function selectPageSize(key: string | number) {
  pageSize.value = Number(key)
  page.value = 1
}

watch(pageCount, count => {
  if (page.value > count) page.value = count
})
</script>

<template>
  <div class="inator-table-pagination">
    <n-pagination
      v-model:page="page"
      :page-count="pageCount"
      :page-size="pageSize"
    />
    <n-dropdown :options="options" trigger="click" placement="bottom-end" @select="selectPageSize">
      <SoftButton size="small" class="inator-table-pagination__size" :aria-label="`${pageSize} / page, rows per page`">
        {{ pageSize }} / page
        <template #icon><n-icon aria-hidden="true" :component="ChevronDownOutline" /></template>
      </SoftButton>
    </n-dropdown>
  </div>
</template>

<style scoped>
.inator-table-pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 16px;
  border-top: 1px solid rgba(255, 255, 255, .1);
  background: rgba(255, 255, 255, .018);
}

.inator-table-pagination__size {
  white-space: nowrap;
}

@media (max-width: 640px) {
  .inator-table-pagination {
    padding: 12px;
  }
}
</style>

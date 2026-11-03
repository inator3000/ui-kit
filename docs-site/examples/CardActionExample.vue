<script setup lang="ts">
import { AddOutline, CreateOutline, EllipsisVerticalOutline, TrashOutline } from '@vicons/ionicons5'
import { CardAction } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="row">
    <CardAction label="Edit"><CreateOutline /></CardAction>
    <CardAction label="Add"><AddOutline /></CardAction>
    <CardAction label="More"><EllipsisVerticalOutline /></CardAction>
    <CardAction label="Delete" disabled><TrashOutline /></CardAction>
  </div>
</template>

<style scoped>
.row { display: flex; gap: 8px; }
</style>

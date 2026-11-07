<script setup lang="ts">
import { AddOutline, ArrowForwardOutline, CreateOutline, EllipsisVerticalOutline, TrashOutline } from '@vicons/ionicons5'
import { CardAction } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="row">
    <CardAction label="Edit"><CreateOutline /></CardAction>
    <CardAction label="Add"><AddOutline /></CardAction>
    <CardAction label="More"><EllipsisVerticalOutline /></CardAction>
    <CardAction label="Delete" disabled><TrashOutline /></CardAction>
    <CardAction label="All things" to="/things"><ArrowForwardOutline /></CardAction>
  </div>
</template>

<style scoped>
.row { display: flex; gap: 8px; }
</style>

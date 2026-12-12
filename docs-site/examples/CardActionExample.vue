<script setup lang="ts">
import { CardAction, icons } from '@inator3000/ui-kit/v2'
</script>

<template>
  <div class="row">
    <CardAction label="Edit"><icons.edit /></CardAction>
    <CardAction label="Add"><icons.add /></CardAction>
    <CardAction label="More"><icons.more /></CardAction>
    <CardAction label="Delete" disabled><icons.delete /></CardAction>
    <CardAction label="All things" to="/things"><icons.next /></CardAction>
  </div>
</template>

<style scoped>
.row { display: flex; gap: 8px; }
</style>

<script setup lang="ts">
import { Card, CardContent, CardHeader, icons, CardAction } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Notes & tags">
      <template #actions>
        <CardAction label="Add a tag"><icons.add /></CardAction>
        <CardAction label="Edit notes"><icons.edit /></CardAction>
      </template>
    </CardHeader>
    <CardContent>
      <p class="note">Proxmox host. BIOS password in the vault.<br />Fans replaced 2025-09.</p>
    </CardContent>
  </Card>
</template>

<style scoped>
.note { margin: 0; font-size: 14px; line-height: 1.45; }
</style>

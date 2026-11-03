<script setup lang="ts">
import { AddOutline, CreateOutline } from '@vicons/ionicons5'
import { CardAction } from '@inator/ui-kit'
import { Card, CardContent, CardHeader } from '@inator/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Notes & tags">
      <template #actions>
        <CardAction label="Add a tag" :icon="AddOutline" />
        <CardAction label="Edit notes" :icon="CreateOutline" />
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

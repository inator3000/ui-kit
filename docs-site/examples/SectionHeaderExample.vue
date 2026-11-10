<script setup lang="ts">
import { AddOutline } from '@vicons/ionicons5'
import { Card, CardAction, CardContent, CardHeader, SectionHeader } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="group">
    <SectionHeader title="Parts & slots" hint="3 installed" size="sm">
      <template #actions>
        <CardAction label="Add class"><AddOutline /></CardAction>
      </template>
    </SectionHeader>
    <Card>
      <CardHeader title="Server" hint="2 of 4 slots" />
      <CardContent><p class="text">The cards under the heading start where it starts.</p></CardContent>
    </Card>
    <Card>
      <CardHeader title="Memory module" hint="4 of 4 slots" />
      <CardContent><p class="text">No inset, no padding, no line around the heading.</p></CardContent>
    </Card>
  </div>
</template>

<style scoped>
.group { display: grid; gap: 10px; }
.text { margin: 0; font-size: 14px; line-height: 1.5; }
</style>

<script setup lang="ts">
import { Card, CardContent, CardHeader } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Maintenance" hint="€42 spent" />
    <CardContent>
      <p class="line"><strong>Dust clean</strong> · due in 28 days</p>
      <p class="line"><strong>Replace fans</strong> · done 12 Sept 2025 · €42</p>
    </CardContent>
  </Card>
</template>

<style scoped>
.line { margin: 0; font-size: 14px; line-height: 1.6; }
.line + .line { margin-top: 4px; }
</style>

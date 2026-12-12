<script setup lang="ts">
import { Card, CardContent, CardHeader } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Photos" />
    <CardContent>
      <div class="frame">1 / 5</div>
    </CardContent>
    <CardContent>
      <p class="caption">Two contents share one step between them: a framed photo, then its caption.</p>
    </CardContent>
  </Card>
</template>

<style scoped>
.frame { display: grid; place-items: center; aspect-ratio: 4 / 3; border: 1px solid var(--color-border); border-radius: 10px; background: var(--color-surface-inset); color: var(--color-text-muted); font-family: var(--ik-font-mono); font-size: 12px; }
.caption { margin: 0; color: var(--color-text-muted); font-size: 13px; line-height: 1.5; }
</style>

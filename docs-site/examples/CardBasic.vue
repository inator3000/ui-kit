<script setup lang="ts">
import { Card, CardContent, CardHeader } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardHeader title="Purchase & warranty" />
    <CardContent>
      <dl class="kv">
        <dt>Bought</dt><dd>10 May 2024</dd>
        <dt>Price</dt><dd>€1,450</dd>
        <dt>Shop</dt><dd>Servers Direct</dd>
        <dt>Warranty</dt><dd>until 10 May 2028</dd>
      </dl>
    </CardContent>
  </Card>
</template>

<style scoped>
.kv { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px 16px; margin: 0; font-size: 14px; }
.kv dt { color: var(--color-text-muted); }
.kv dd { margin: 0; text-align: right; font-weight: 500; }
</style>

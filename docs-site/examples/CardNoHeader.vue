<script setup lang="ts">
import { Card, CardContent } from '@inator3000/ui-kit/v2'
</script>

<template>
  <Card>
    <CardContent>
      <p class="text">A card with no title renders no header: the content starts the step down.</p>
    </CardContent>
  </Card>
</template>

<style scoped>
.text { margin: 0; font-size: 14px; line-height: 1.5; }
</style>

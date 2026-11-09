<script setup lang="ts">
import { CreateOutline } from '@vicons/ionicons5'
import { CardAction } from '@inator/ui-kit'
import { Card, CardContent, CardHeader } from '@inator/ui-kit/v2'
</script>

<template>
  <div class="stack">
    <Card>
      <CardHeader title="Today" hint="Mon 9 Nov">
        <template #aside>1 drink today · 0.1 L water · <span class="star">★</span> 5.0</template>
      </CardHeader>
      <CardContent>
        <p class="line"><strong>Espresso</strong> · 08:12</p>
      </CardContent>
    </Card>
    <Card>
      <CardHeader title="This week" aside="8 drinks">
        <template #actions>
          <CardAction label="Edit" :icon="CreateOutline" />
        </template>
      </CardHeader>
      <CardContent>
        <p class="line">Mon–Sun · 1.2 L of water</p>
      </CardContent>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: 14px; }
.line { margin: 0; font-size: 14px; line-height: 1.6; }
.star { color: var(--color-brand); }
</style>

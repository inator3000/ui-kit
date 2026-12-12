<script setup lang="ts">
import { ref } from 'vue'
import { Card, CardContent, Field, FormStack, SearchInput, TextInput } from '@inator3000/ui-kit/v2'

const query = ref('')
const name = ref('Server')
</script>

<template>
  <div class="stack">
    <Card>
      <CardContent padding="compact">
        <form role="search" @submit.prevent>
          <SearchInput v-model="query" placeholder="Find a thing by name, model or serial…" aria-label="Find a thing" />
        </form>
      </CardContent>
    </Card>
    <Card>
      <CardContent padding="even">
        <FormStack>
          <Field label="Name">
            <TextInput v-model="name" />
          </Field>
        </FormStack>
      </CardContent>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: var(--ik-card-step); }
</style>

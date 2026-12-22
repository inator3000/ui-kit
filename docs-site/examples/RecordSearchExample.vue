<script setup lang="ts">
import { CardRows, Field, LoadFailure, Loading, Row, SearchInput, useRecordSearch } from '@inator3000/ui-kit/v2'

// A picker that looks people up on the server. "Nobody by that name" only once
// the server has said so; "down" fails here, so Try again can be seen.
interface Person { id: number, name: string, years: string }
const people: Person[] = [
  { id: 1, name: 'Ostap Kosach', years: '1890–1961' },
  { id: 2, name: 'Olena Kosach', years: '1894–1970' },
  { id: 3, name: 'Petro Melnyk', years: '1921–1999' },
]
const server = (text: string) => new Promise<{ items: Person[] }>((resolve, reject) => {
  setTimeout(() => {
    if (text === 'down') reject(new TypeError('Failed to fetch'))
    else resolve({ items: people.filter(one => one.name.toLowerCase().includes(text.toLowerCase())) })
  }, 600)
})

const { query, status, items, error, retry } = useRecordSearch<Person>({
  search: text => server(text),
})
</script>

<template>
  <Field label="Person" group>
    <SearchInput v-model="query" placeholder="Try kosach, zzz or down" aria-label="Search people" />
    <Loading v-if="status === 'searching' && !items.length" compact label="Searching" />
    <LoadFailure v-else-if="status === 'failed'" :message="error ?? ''" @retry="retry" />
    <p v-else-if="status === 'none'" role="status">Nobody by that name yet.</p>
    <CardRows v-else-if="items.length">
      <Row v-for="person in items" :key="person.id">
        {{ person.name }}
        <template #trailing>{{ person.years }}</template>
      </Row>
    </CardRows>
  </Field>
</template>

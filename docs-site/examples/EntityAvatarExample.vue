<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Card, CardRows, EntityAvatar, Row } from '@inator3000/ui-kit/v2'
import { samplePhotos } from './photoSamples'

// Avatars as the applications draw them: a Thing's cover thumbnail in a
// rounded frame and its initials in the brand tone for a place
// (thinginator), a person's picture or initials in a circle (movieinator,
// with a colour of the person's own), and one whose image fails to load.
const cover = ref('')
onMounted(() => { cover.value = samplePhotos(1)[0]?.thumbnailUrl ?? '' })
</script>

<template>
  <div class="ex-avatars">
    <Card>
      <CardRows>
        <Row>
          <template #leading><EntityAvatar name="Nikon D750" :src="cover" shape="rounded" /></template>
          Nikon D750
        </Row>
        <Row>
          <template #leading><EntityAvatar name="Office" shape="rounded" tone="brand" /></template>
          Office
          <template #trailing><span class="ex-avatars__muted">a place: the brand tone</span></template>
        </Row>
        <Row>
          <template #leading><EntityAvatar name="Misaka Mikoto" :size="30" color="#a78bfa" /></template>
          Misaka Mikoto
          <template #trailing><span class="ex-avatars__muted">a colour of her own</span></template>
        </Row>
        <Row>
          <template #leading><EntityAvatar name="Rei Ayanami" src="/no-such-avatar.png" :size="30" /></template>
          Rei Ayanami
          <template #trailing><span class="ex-avatars__muted">the image failed: initials</span></template>
        </Row>
      </CardRows>
    </Card>
    <div class="ex-avatars__sizes">
      <EntityAvatar name="Server shelf" :src="cover" :size="84" shape="rounded" />
      <EntityAvatar name="Server shelf" :size="84" shape="rounded" tone="brand" />
      <EntityAvatar name="Server shelf" :size="44" />
      <EntityAvatar name="Server shelf" :size="20" color="var(--color-accent, #4ade80)" />
    </div>
  </div>
</template>

<style scoped>
.ex-avatars {
  display: grid;
  gap: 16px;
}
.ex-avatars__sizes {
  display: flex;
  align-items: center;
  gap: 16px;
}
.ex-avatars__muted {
  color: var(--color-text-muted);
  font-size: 12px;
}
</style>

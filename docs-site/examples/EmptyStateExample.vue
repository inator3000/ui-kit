<script setup lang="ts">
import { CubeOutline } from '@vicons/ionicons5'
import { Button, Card, EmptyState } from '@inator/ui-kit/v2'

// A page's one card when there is nothing yet (with the one thing to do),
// the same with an icon and a second way out, a page that cannot show what
// was asked for, and a list filtered to nothing (compact).
</script>

<template>
  <div class="ex-empty">
    <Card>
      <EmptyState
        title="No things yet"
        description="Add the first one: a room, a box, or anything you own."
      >
        <template #actions>
          <Button variant="primary">Add thing</Button>
        </template>
      </EmptyState>
    </Card>
    <Card>
      <EmptyState
        title="No thing has 000-123 yet"
        description="The label may belong to something not added here yet."
      >
        <template #icon><CubeOutline /></template>
        <template #actions>
          <Button>All things</Button>
          <Button variant="primary">Create a thing with this number</Button>
        </template>
      </EmptyState>
    </Card>
    <Card>
      <EmptyState title="This thing is gone" description="It was deleted, or it was never here.">
        <template #actions>
          <Button>All things</Button>
        </template>
      </EmptyState>
    </Card>
    <Card>
      <EmptyState title="Nothing matches" description="Try another word, or clear a filter." compact />
    </Card>
  </div>
</template>

<style scoped>
.ex-empty {
  display: grid;
  gap: 14px;
}
</style>

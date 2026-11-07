<script setup lang="ts">
import { AddOutline, EllipsisVerticalOutline } from '@vicons/ionicons5'
import { Button, Card, CardContent, CardHeader, PageAction, PageHeader, PageShell } from '@inator/ui-kit/v2'

// A whole page: the shell's margins, the header with a ⋮ and the page's
// primary action, the cards one step under it. At a phone's width the
// action leaves the row and floats at the bottom right of the window.
</script>

<template>
  <PageShell class="ex-page">
    <PageHeader title="Things" description="128 things in 14 places · 3 wanted">
      <template #actions>
        <Button icon-only aria-label="More actions">
          <template #icon><EllipsisVerticalOutline /></template>
        </Button>
        <PageAction label="Add thing">
          <template #icon><AddOutline /></template>
        </PageAction>
      </template>
    </PageHeader>
    <Card>
      <CardHeader title="Recently added" hint="7 this week" />
      <CardContent>The cards follow the header one step apart, as wide as the page.</CardContent>
    </Card>
    <Card>
      <CardHeader title="Places" />
      <CardContent>Garage, Office, Kitchen, the shelf in the hall.</CardContent>
    </Card>
  </PageShell>
</template>

<style scoped>
/* The shell is as wide as its pane; a dashed line stands in for the pane's edge. */
.ex-page {
  box-sizing: border-box;
  width: 100%;
  border: 1px dashed var(--color-border);
  border-radius: 12px;
}
</style>

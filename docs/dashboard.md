# Dashboard header

Use `DashboardHeader` as the first child of `PageShell` on authenticated root
dashboards. It standardizes the local-time greeting and the only canonical
dashboard subtitle: the browser-local calendar date plus ISO week number.

```vue
<DashboardHeader :username="auth.user?.username ?? ''">
  <template #actions>
    <ResponsivePageAction label="New transaction" @click="createTransaction" />
  </template>
</DashboardHeader>
```

The rendered contract is:

- `Good morning, username`, `Good afternoon, username`, `Good evening, username`,
  or `Late night, username`, based on browser-local time;
- `Sat, July 25, 2026 · week 30`, based on the same local date;
- desktop actions in `#actions`, optional contextual metadata in `#meta`, and
  exceptional mobile-only controls in `#mobile-actions`.

Do not append a workspace name such as `Personal` or recreate greeting, date,
or ISO-week helpers in applications. Workspace scope already belongs to the
authenticated session and should only appear when it carries useful,
non-duplicated information.

## Page subtitles

Ordinary `PageHeader` subtitles are optional. Use one only for information not
already visible on the page, such as counts, active ranges, current status, or
warnings. Generic copy such as “Manage accounts” or a restatement of the page
title should be omitted.

On desktop the title block keeps the canonical `56.7px` two-line rhythm even
when no subtitle is rendered, so actions retain their normal height and
alignment. Mobile removes that reserved height; an absent subtitle consumes no
space, while a real informational subtitle expands naturally.

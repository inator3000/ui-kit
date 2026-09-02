# Changelog

## 0.2.9 — 2026-09-02

- Add `TokenSettingsPanel` and `InviteSettingsPanel` composites around the
  existing injected credential managers, including recovery, modal lifecycle,
  permission gates, and typed operation-result events.
- Preserve application extension points for custom unavailable/notices,
  show-once token quick starts, and post-panel settings content.
- Remove the unused `MobileActionMenu` compatibility alias and the deprecated
  numeric `PageCard.padding` prop. Use `ActionMenu` and `PageCard flush`.

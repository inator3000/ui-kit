# Changelog

## 0.2.20 — 2026-09-04

- Focus the safe cancel action when a confirmation dialog opens while keeping
  its close control in the normal keyboard tab order.

## 0.2.17 — 2026-09-04

- Align shared table pagination controls to the right edge of the footer.

## 0.2.16 — 2026-09-04

- Add `TablePagination` with shared page controls and an Inator dropdown for
  selecting the number of rows per page.

## 0.2.15 — 2026-09-03

- Standardize paginated data-table footers with centered controls, a clear
  divider, and responsive padding.

## 0.2.11 — 2026-09-02

- Apply the filter popover inset through the Naive UI surface theme instead of
  nesting it inside the native padding. The resulting single 14px/16px inset
  keeps filters clear of the border without making the panel oversized.

## 0.2.10 — 2026-09-02

- Give shared filter popovers a canonical 20px internal inset so fields,
  toggles, and reset actions do not crowd the surface boundary.

## 0.2.9 — 2026-09-02

- Add `TokenSettingsPanel` and `InviteSettingsPanel` composites around the
  existing injected credential managers, including recovery, modal lifecycle,
  permission gates, and typed operation-result events.
- Preserve application extension points for custom unavailable/notices,
  show-once token quick starts, and post-panel settings content.
- Remove the unused `MobileActionMenu` compatibility alias and the deprecated
  numeric `PageCard.padding` prop. Use `ActionMenu` and `PageCard flush`.

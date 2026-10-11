import type { ComputedRef, InjectionKey } from 'vue'

/** True while a FilterPopover shows its fields in the phone's bottom sheet. */
export const filterSheetKey: InjectionKey<ComputedRef<boolean>> = Symbol('inator-filter-sheet')

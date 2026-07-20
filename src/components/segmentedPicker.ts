import type { Component } from 'vue'

export type SegmentedPickerValue = string | number | null

export interface SegmentedPickerOption<T extends SegmentedPickerValue = SegmentedPickerValue> {
  value: T
  label: string
  tone?: string
  icon?: Component
  indicator?: boolean
  disabled?: boolean
}

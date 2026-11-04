import type { InjectionKey, Ref } from 'vue'

/** What a `RadioGroup` gives its `Radio`s. */
export type RadioGroupContext = {
  name: string
  value: Readonly<Ref<unknown>>
  disabled: Readonly<Ref<boolean>>
  pick: (value: unknown) => void
}

export const RADIO_GROUP: InjectionKey<RadioGroupContext> = Symbol('ik-radio-group')

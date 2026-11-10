import type { InjectionKey, Ref } from 'vue'

/**
 * What a `Field` gives the `TextInput` inside it. The input names itself by
 * the caption (`aria-labelledby` → `captionId`) rather than by the whole
 * `<label>`, whose text would bring in the error, a help line and the name
 * of a button inside the control (the × "Clear", the eye "Show password");
 * and it is described by the field's error while there is one
 * (`aria-describedby` → `errorId`), so the reason stays with the input after
 * the alert has been read. `null` inside a group: a legend names the
 * fieldset, not each control. In a `floating` field the input keeps a
 * placeholder (a space when it has none of its own), which is how the
 * field's style tells an empty input from a filled one.
 */
export type FieldContext = {
  captionId: string
  /** The error's id while the field shows one. */
  errorId: Readonly<Ref<string | undefined>>
  /** The caption floats inside the control's box. */
  floating: Readonly<Ref<boolean>>
}

export const FIELD: InjectionKey<FieldContext | null> = Symbol('ik-field')

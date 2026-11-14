import type { InjectionKey, Ref } from 'vue'

/**
 * A `TextInput`'s length limit as its `Field` shows it at the right end of
 * the caption's line: "n / max", or for a moment "Cut to N characters".
 */
export type FieldCounter = {
  id: string
  text: string
  /** The visually hidden words after it (" characters"), for the input's description. */
  spoken: string
  atLimit: boolean
  /** The text is the cut notice, not the count. */
  notice: boolean
  pulse: 'motion' | 'still' | null
}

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
 * field's style tells an empty input from a filled one. An input with a
 * `maxlength` puts its counter in `counter`, which the field draws at the
 * right end of the caption's line (not in a floating field: there the
 * input keeps it in its own end padding).
 */
export type FieldContext = {
  captionId: string
  /** The error's id while the field shows one. */
  errorId: Readonly<Ref<string | undefined>>
  /** The caption floats inside the control's box. */
  floating: Readonly<Ref<boolean>>
  /** The input's length counter, drawn on the caption's line; null when none shows. */
  counter?: Ref<FieldCounter | null>
}

export const FIELD: InjectionKey<FieldContext | null> = Symbol('ik-field')

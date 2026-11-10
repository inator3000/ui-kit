import type { InjectionKey } from 'vue'

/**
 * The id of a `Field`'s caption, for the `TextInput` inside it: the input
 * names itself by the caption (`aria-labelledby`) rather than by the whole
 * `<label>`, whose text would bring in the error, a help line and the name
 * of a button inside the control (the × "Clear", the eye "Show password").
 * `null` inside a group: a legend names the fieldset, not each control.
 */
export const FIELD_CAPTION: InjectionKey<string | null> = Symbol('ik-field-caption')

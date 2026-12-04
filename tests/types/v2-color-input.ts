// 2.63.0: v2 ColorInput as cheatinator's marker colour binds it.
import { h, ref } from 'vue'
import { ColorInput } from '../../src/v2'

const color = ref<string | null>('#3fa9f5')
const node = h(ColorInput, { modelValue: color.value, 'onUpdate:modelValue': (value: string | null) => { color.value = value }, clearable: true, pickerLabel: 'Pick a colour' })
// @ts-expect-error a colour is a string
const wrong = h(ColorInput, { modelValue: 0x3fa9f5 })
void [node, wrong]

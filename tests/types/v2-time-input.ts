// 2.64.0: v2 TimeInput as todoinator's task dialog binds it.
import { h, ref } from 'vue'
import { TimeInput } from '../../src/v2'

const due = ref<string | null>('09:30')
const node = h(TimeInput, { modelValue: due.value, 'onUpdate:modelValue': (value: string | null) => { due.value = value }, step: 15, min: '08:00', max: '18:00', clearable: true })
// @ts-expect-error a time is "HH:mm", not milliseconds
const wrong = h(TimeInput, { modelValue: 34200000 })
void [node, wrong]

// 2.60.0: the v2 Slider's props as movieinator's rating control passes them.
import { h } from 'vue'
import { Slider, type SliderMark } from '../../src/v2'

const marks: SliderMark[] = [{ value: 0, label: '0' }, { value: 10, label: '10' }]
const nodes = [
  h(Slider, {
    modelValue: null,
    min: 0,
    max: 10,
    step: 0.1,
    disabled: false,
    marks: [...marks, 5],
    valueText: (value: number) => `${value} out of 10`,
    'onUpdate:modelValue': (value: number) => void value,
  }),
  // @ts-expect-error a value is a number
  h(Slider, { modelValue: '5' }),
]
void nodes

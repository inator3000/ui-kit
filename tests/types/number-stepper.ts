import { h } from 'vue'
import { NumberStepper } from '../../src'

// An application imports the stepper from the root and binds its documented
// props and v-model.
const servings = h(NumberStepper, {
  modelValue: 4,
  min: 1,
  max: 99,
  step: 1,
  prefix: '×',
  ariaLabel: 'Servings',
  decreaseLabel: 'Fewer servings',
  increaseLabel: 'More servings',
  disabled: false,
  'onUpdate:modelValue': (value: number) => value,
})

// An empty field is a null value.
const empty = h(NumberStepper, { modelValue: null })

// @ts-expect-error the value is a number, not its text
const text = h(NumberStepper, { modelValue: '4' })

void [servings, empty, text]

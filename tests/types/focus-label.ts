import { h, withDirectives } from 'vue'
import { NDatePicker } from 'naive-ui'
import { vFocusLabel } from '../../src'

// An application names a naive-ui picker with the kit directive.
withDirectives(h(NDatePicker, { type: 'date' }), [[vFocusLabel, 'Watch date']])

// The Studio page's parsing. brain app test idea runs this through test/ui.sh.
import assert from 'node:assert/strict'
import { slugOf, titleIn } from '../ui/main.js'

assert.equal(slugOf('Custom firmware for the M-Wave FM1 synth\nmore'), 'custom-firmware-for-the-m-wave-fm1-synth', 'the first line, as idea_new names it')
assert.equal(slugOf('  Wärmepumpe: lohnt sich das?  '), 'waermepumpe-lohnt-sich-das')
assert.ok(slugOf('x'.repeat(80) + ' y').length <= 40, 'never longer than a project name may be')
assert.equal(slugOf('???'), '', 'nothing usable is no name')
assert.equal(titleIn('# An idea\n\n## Idea\nAn idea\n'), 'An idea')
assert.equal(titleIn(''), '')
console.log('2 idea ui checks passed')

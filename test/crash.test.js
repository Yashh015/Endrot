const test = require('node:test')
const assert = require('node:assert')
const { mayRestart, trimLog } = require('../src/core/crash')

test('one restart, then not again for 10 minutes', () => {
  assert.strictEqual(mayRestart(undefined, 1e9), true)
  assert.strictEqual(mayRestart(1e9, 1e9 + 599_999), false)
  assert.strictEqual(mayRestart(1e9, 1e9 + 600_000), true)
})

test('a clock set back never allows a loop', () => {
  assert.strictEqual(mayRestart(2e9, 1e9), false)
})

test('the log keeps its newest part, whole lines only, and stays under the limit', () => {
  const out = trimLog('old line\n'.repeat(100_000) + 'newest\n')
  assert.ok(out.length <= 256 * 1024)
  assert.ok(out.startsWith('old line\n'))
  assert.ok(out.endsWith('newest\n'))
  assert.strictEqual(trimLog('short\n'), 'short\n')
})

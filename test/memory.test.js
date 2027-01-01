const test = require('node:test')
const assert = require('node:assert')
const { isLight, limits } = require('../src/core/memory')

const GB = 2 ** 30

test('automatic under 8 GB; an 8 GB PC reports a little less and still counts as 8', () => {
  assert.strictEqual(isLight(undefined, 4 * GB), true)
  assert.strictEqual(isLight(undefined, 7.8 * GB), false)
})

test('your own choice wins', () => {
  assert.strictEqual(isLight(true, 32 * GB), true)
  assert.strictEqual(isLight(false, 4 * GB), false)
})

test('light keeps one feed and lets it go after 5 minutes', () => {
  assert.deepStrictEqual(limits(true, 32 * GB), { live: 1, second: false, closeAfter: 5 * 60 * 1000 })
})

test('with memory to spare all five feeds stay open, so going back to one never loads it again', () => {
  assert.deepStrictEqual(limits(false, 11.9 * GB), { live: 5, second: true, closeAfter: 0 })
})

test('an 8 GB PC keeps three feeds', () => {
  assert.deepStrictEqual(limits(false, 7.8 * GB), { live: 3, second: true, closeAfter: 0 })
})

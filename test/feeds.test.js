const test = require('node:test')
const assert = require('node:assert')
const { isBlank, remember, startWith, createSlowWatch } = require('../src/core/feeds')

test('the feed you used last comes first', () => {
  assert.deepStrictEqual(remember(['x', 'reddit'], 'reddit'), ['reddit', 'x'])
  assert.deepStrictEqual(startWith(['reddit', 'x'], ['x', 'reddit']), ['reddit', 'x'])
})

test('a missing or damaged history starts with X', () => {
  for (const saved of [undefined, null, 'reddit', [], ['myspace']]) assert.deepStrictEqual(startWith(saved, ['x', 'reddit']), ['x'])
})

test('a site that answers in time is never called slow, one that does not is', () => {
  const slow = [], timers = []
  const watch = createSlowWatch(n => slow.push(n), (fn, ms) => { const t = { fn, ms, live: true }; timers.push(t); return () => { t.live = false } })
  watch.start('x'); watch.stop('x'); watch.start('youtube')
  assert.deepStrictEqual(timers.map(t => [t.ms, t.live]), [[8000, false], [8000, true]])
  timers.filter(t => t.live).forEach(t => t.fn())
  assert.deepStrictEqual(slow, ['youtube'])
})

test('a feed still waiting for its first load is never loaded a second time', () => {
  assert.strictEqual(isBlank({ asked: false, loading: false, url: '' }), false)
  assert.strictEqual(isBlank({ asked: true, loading: true, url: '' }), false)
  assert.strictEqual(isBlank({ asked: true, loading: false, url: 'https://x.com/' }), false)
})

test('a feed whose load was cancelled is blank, and is loaded again', () => {
  assert.strictEqual(isBlank({ asked: true, loading: false, url: '' }), true)
  assert.strictEqual(isBlank({ asked: true, loading: false, url: 'chrome-error://chromewebdata/' }), true)
})

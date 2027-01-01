const test = require('node:test')
const assert = require('node:assert')
const { statusOf, keyTaken, createToast, createPress, heldMs } = require('../src/core/status')

test('on and paused each say so', () => {
  assert.deepStrictEqual(statusOf(true, true), { on: true, title: 'Endrot is on',
    detail: 'Shows while Claude works', tooltip: 'Endrot: on', state: 'On', action: 'Pause' })
  assert.deepStrictEqual(statusOf(false, true), { on: false, title: 'Endrot is paused',
    detail: 'Ctrl+Alt+F to resume', tooltip: 'Endrot: paused', state: 'Paused', action: 'Resume' })
})

test('a taken key is never offered as the way back', () => {
  assert.strictEqual(statusOf(false, false).detail, 'Right-click the tray icon to resume')
  assert.strictEqual(keyTaken(false).detail, 'Right-click the tray icon to resume')
  assert.deepStrictEqual(keyTaken(true), { on: true, title: 'Ctrl+Alt+F is used by another app',
    detail: 'Right-click the tray icon to pause' })
})

test('a second message replaces the first and gets its full time', () => {
  const log = []
  const timers = []
  const schedule = (fn, ms) => { const t = { fn, ms, live: true }; timers.push(t); return () => { t.live = false } }
  const toast = createToast({ show: m => log.push(m), hide: () => log.push('hide') }, schedule)
  toast.show('a'); toast.show('b', 6000)
  assert.deepStrictEqual(timers.map(t => [t.ms, t.live]), [[2000, false], [6000, true]])
  timers[1].fn()
  assert.deepStrictEqual(log, ['a', 'b', 'hide'])
})

test('holding the key is one press; pressing again later is another', () => {
  let time = 0
  let count = 0
  const press = createPress(() => count++, () => time)
  for (time of [0, 500, 533, 566, 1100]) press() // held: each repeat restarts the 600 ms wait
  assert.strictEqual(count, 1)
  time = 1700; press()
  assert.strictEqual(count, 2)
})

test('holding the key is one press on the slowest Windows repeat delay too', () => {
  let time = 0
  let count = 0
  const press = createPress(() => count++, () => time, heldMs(3))
  for (time of [0, 1000, 1033, 1066]) press()
  assert.strictEqual(count, 1)
  assert.strictEqual(heldMs(1), 600) // the Windows default keeps quick second presses quick
})

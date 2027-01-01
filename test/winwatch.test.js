const test = require('node:test')
const assert = require('node:assert')
const { watchClaude, isClaudeApp, hwndOf, keyboardDelay, covers } = require('../src/app/winwatch')

test('the desktop app counts as Claude, its CLI and other apps do not', () => {
  assert.ok(isClaudeApp(String.raw`C:\Program Files\WindowsApps\Claude_3.6556.2.0_x64__pzs8sxrjxfjjc\app\Claude.exe`))
  assert.ok(isClaudeApp(String.raw`C:\Users\me\AppData\Local\AnthropicClaude\app-1.0.0\claude.exe`))
  assert.ok(!isClaudeApp(String.raw`C:\Users\me\AppData\Local\Claude-Data\x\claude-code\2.1.308\y\claude.exe`))
  assert.ok(!isClaudeApp(String.raw`C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe`))
  assert.ok(!isClaudeApp(''))
})

test('hooks set up, report who is in front once, and come off cleanly', () => {
  const seen = []
  const stop = watchClaude(present => seen.push(present))
  stop()
  assert.strictEqual(seen.length, 1)
  assert.strictEqual(typeof seen[0], 'boolean')
})

test('a native window handle reads the same on 64- and 32-bit buffers', () => {
  const wide = Buffer.alloc(8); wide.writeBigUInt64LE(0x1234abn)
  const narrow = Buffer.alloc(4); narrow.writeUInt32LE(0x1234ab)
  assert.strictEqual(hwndOf(wide), 0x1234ab)
  assert.strictEqual(hwndOf(narrow), 0x1234ab)
})

test('the keyboard repeat delay is one of the four Windows steps', () => {
  assert.ok([0, 1, 2, 3].includes(keyboardDelay()))
})

test('the side bar only counts as beside Claude where its window really is', () => {
  const strip = { x: 1908, y: 475, width: 12, height: 80 }
  assert.ok(covers({ left: -8, top: -8, right: 1928, bottom: 1048 }, strip)) // maximised: Windows adds 8 px all round
  assert.ok(!covers({ left: 100, top: 0, right: 1500, bottom: 1000 }, strip)) // stops short of the edge
  assert.ok(!covers({ left: 1920, top: 0, right: 3840, bottom: 1080 }, strip)) // on the next screen
  assert.ok(!covers({ left: 0, top: 500, right: 1920, bottom: 1080 }, strip)) // covers only half of it
  assert.ok(!covers(null, strip)) // Claude's window is gone
})

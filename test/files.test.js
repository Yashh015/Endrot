const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { appendLog, readJson, writeJson } = require('../src/app/files')

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'endrot-'))

test('what was written is read back', () => {
  const file = path.join(temp(), 'x.json')
  writeJson(file, { a: [1] })
  assert.deepStrictEqual(readJson(file, null), { a: [1] })
})

test('a damaged or missing file gives the fallback', () => {
  const file = path.join(temp(), 'x.json')
  assert.deepStrictEqual(readJson(file, { a: 1 }), { a: 1 })
  fs.writeFileSync(file, '{ broken')
  assert.deepStrictEqual(readJson(file, { a: 1 }), { a: 1 })
})

test('writing leaves no temp file behind', () => {
  const dir = temp()
  writeJson(path.join(dir, 'x.json'), { a: 1 })
  assert.deepStrictEqual(fs.readdirSync(dir), ['x.json'])
})

test('a file that cannot be written never stops the app', () => {
  assert.doesNotThrow(() => writeJson(path.join(temp(), 'missing', 'x.json'), 1))
})

test('the log is written even before the data folder exists', () => {
  const file = path.join(temp(), 'new', 'error.log')
  appendLog(file, 'first\n')
  appendLog(file, 'second\n')
  assert.strictEqual(fs.readFileSync(file, 'utf8'), 'first\nsecond\n')
})

test('a log that keeps growing is cut down to its newest lines', () => {
  const file = path.join(temp(), 'error.log')
  fs.writeFileSync(file, 'é old\n'.repeat(60_000))
  appendLog(file, 'newest\n')
  assert.ok(fs.statSync(file).size <= 256 * 1024)
  assert.ok(fs.readFileSync(file, 'utf8').endsWith('newest\n'))
})

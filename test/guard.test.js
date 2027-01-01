const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { lock, isLocal, isHook } = require('../src/core/guard')

const DIR = path.join(__dirname, '..', 'src', 'pages')
const PAGES = fs.readdirSync(DIR)

test('every page of ours may load nothing and run only its own script', () => {
  assert.ok(PAGES.length >= 6)
  for (const file of PAGES) {
    const html = lock(fs.readFileSync(path.join(DIR, file), 'utf8'), 'abc123')
    assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none';[^"]*script-src 'nonce-abc123'/, file)
    assert.doesNotMatch(html, /<script>/, file)
    assert.doesNotMatch(html, /<[^>]+\son\w+=/, `${file}: an inline handler would be blocked`)
  }
})

test('a page the lock has no place in is refused, never served open', () => {
  assert.throws(() => lock('<p>hi</p>', 'abc'))
})

test('only a request to this PC by its own address counts', () => {
  assert.strictEqual(isLocal({ headers: { host: '127.0.0.1:47321' } }, 47321), true)
  // A site can point its own name at 127.0.0.1; the Host header still gives it away.
  for (const host of ['evil.example:47321', 'localhost:47321', '127.0.0.1:1', undefined]) assert.strictEqual(isLocal({ headers: { host } }, 47321), false)
})

test("Claude's hooks get through, a browser never does", () => {
  const host = '127.0.0.1:47321'
  assert.strictEqual(isHook({ method: 'POST', headers: { host } }, 47321), true)
  assert.strictEqual(isHook({ method: 'GET', headers: { host } }, 47321), false)
  assert.strictEqual(isHook({ method: 'POST', headers: { host, origin: 'https://evil.example' } }, 47321), false)
  assert.strictEqual(isHook({ method: 'POST', headers: { host, 'sec-fetch-site': 'cross-site' } }, 47321), false)
  assert.strictEqual(isHook({ method: 'POST', headers: { host: 'evil.example:47321' } }, 47321), false)
})

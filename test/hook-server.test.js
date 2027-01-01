const test = require('node:test')
const assert = require('node:assert')
const { once } = require('events')
const { startHookServer } = require('../src/app/hook-server')

async function serve(t) {
  const heard = []
  const server = startHookServer({ port: 0, onHook: name => heard.push(name), onError: assert.fail })
  await once(server, 'listening')
  t.after(() => server.close())
  return { heard, post: (name, headers) => fetch(`http://127.0.0.1:${server.address().port}/${name}`, { method: 'POST', headers }) }
}

test('a hook is heard and answered with nothing, so nothing reaches Claude', async t => {
  const { heard, post } = await serve(t)
  const res = await post('prompt')
  assert.strictEqual(res.status, 204)
  assert.strictEqual(await res.text(), '')
  assert.deepStrictEqual(heard, ['prompt'])
})

test('a web page and unknown names are not heard', async t => {
  const { heard, post } = await serve(t)
  await post('prompt', { origin: 'https://evil.example' })
  await post('nonsense')
  assert.deepStrictEqual(heard, [])
})

const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { merge, install, update, remove, linked } = require('../src/app/install-hooks')
const plugin = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'plugin', 'hooks', 'hooks.json'), 'utf8')).hooks

test('installs exactly the plugin hooks, idle reminders filtered out', () => {
  assert.deepStrictEqual(merge({}).hooks, plugin)
  assert.match(merge({}).hooks.Notification[0].matcher, /permission_prompt/)
  assert.doesNotMatch(merge({}).hooks.Notification[0].matcher, /idle_prompt/)
})

test('replaces the old curl hooks, including events the plugin no longer uses', () => {
  const old = { hooks: [{ type: 'command', command: 'curl -s -m 1 -d "" http://127.0.0.1:47321/end || exit 0' }] }
  const out = merge({ hooks: { SessionEnd: [old], Notification: [old] } })
  assert.strictEqual(out.hooks.SessionEnd, undefined)
  assert.deepStrictEqual(out.hooks.Notification, plugin.Notification)
})

test('keeps other settings and other hooks', () => {
  const other = { hooks: [{ type: 'command', command: 'echo mine' }] }
  const out = merge({ model: 'opus', hooks: { Stop: [other], PreToolUse: [other] } })
  assert.strictEqual(out.model, 'opus')
  assert.deepStrictEqual(out.hooks.PreToolUse, [other])
  assert.deepStrictEqual(out.hooks.Stop[0], other)
  assert.strictEqual(out.hooks.Stop.length, 2)
})

test('running twice does not duplicate', () => {
  const twice = merge(merge({}))
  assert.deepStrictEqual(twice.hooks, plugin)
})

test('broken settings.json is left untouched', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')), 'settings.json')
  fs.writeFileSync(file, '{ broken')
  assert.throws(() => install(file))
  assert.strictEqual(fs.readFileSync(file, 'utf8'), '{ broken')
})

test('missing settings.json is created, and a backup kept otherwise', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-'))
  const file = path.join(dir, 'settings.json')
  install(file)
  assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).hooks.Stop)
  install(file)
  assert.ok(fs.existsSync(file + '.bak'))
})

test('re-running keeps the backup of your original settings', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')), 'settings.json')
  fs.writeFileSync(file, '{"model":"opus"}')
  install(file); install(file)
  assert.strictEqual(fs.readFileSync(file + '.bak', 'utf8'), '{"model":"opus"}')
})

const temp = text => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')), '.claude', 'settings.json')
  if (text !== undefined) { fs.mkdirSync(path.dirname(file)); fs.writeFileSync(file, text) }
  return file
}

test('disconnecting takes out only our hooks', () => {
  const mine = { model: 'opus', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }
  const file = temp(JSON.stringify(mine))
  install(file); assert.strictEqual(linked(file).hooks, true)
  remove(file); assert.strictEqual(linked(file).hooks, false)
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(file, 'utf8')), mine)
})

test('disconnecting leaves no empty hooks behind, and never makes or breaks a file', () => {
  const file = temp('{"model":"opus"}')
  install(file); remove(file)
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { model: 'opus' })
  const none = temp(); remove(none); assert.strictEqual(fs.existsSync(none), false)
  const broken = temp('{ broken'); assert.throws(() => remove(broken)); assert.strictEqual(fs.readFileSync(broken, 'utf8'), '{ broken')
})

test('connecting works when Claude has no settings yet, and on a file saved by Notepad', () => {
  const none = temp(); install(none); assert.strictEqual(linked(none).hooks, true)
  const bom = temp('\uFEFF{"model":"opus"}'); install(bom)
  assert.strictEqual(JSON.parse(fs.readFileSync(bom, 'utf8')).model, 'opus')
})

test('the plugin counts as connected, unless it is switched off', () => {
  assert.deepStrictEqual(linked(temp('{"enabledPlugins":{"endrot@endrot":true}}')), { hooks: false, plugin: true })
  assert.deepStrictEqual(linked(temp('{"enabledPlugins":{"endrot@endrot":false}}')), { hooks: false, plugin: false })
  // Added before the app was renamed: it still works, and adding our hooks too would send everything twice.
  assert.strictEqual(linked(temp('{"enabledPlugins":{"true-brainrot@true-brainrot":true}}')).plugin, true)
  for (const text of [undefined, '{ broken', 'null']) assert.deepStrictEqual(linked(temp(text)), { hooks: false, plugin: false })
})

test("Claude's settings are swapped in whole, never half written", () => {
  const file = temp('{"model":"opus"}')
  const real = fs.writeFileSync
  fs.writeFileSync = (to, ...rest) => { if (to === file) throw new Error('wrote over the live file'); return real(to, ...rest) }
  try { install(file); remove(file) } finally { fs.writeFileSync = real }
  assert.deepStrictEqual(fs.readdirSync(path.dirname(file)).sort(), ['settings.json', 'settings.json.bak'])
})

test('Claude never waits for a hook', () => {
  for (const groups of Object.values(plugin)) for (const g of groups) for (const h of g.hooks) assert.strictEqual(h.async, true)
})

test('older hooks of ours are updated once, and nobody else is connected', () => {
  const old = temp(JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'curl http://127.0.0.1:47321/stop' }] }] } }))
  assert.strictEqual(update(old), true)
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(old, 'utf8')).hooks, plugin)
  assert.strictEqual(update(old), false)
  const none = temp('{"model":"opus"}')
  assert.strictEqual(update(none), false)
  assert.strictEqual(fs.readFileSync(none, 'utf8'), '{"model":"opus"}')
})

test('a broken or missing settings file is left alone on start', () => {
  const file = temp('{ broken')
  assert.strictEqual(update(file), false)
  assert.strictEqual(fs.readFileSync(file, 'utf8'), '{ broken')
  const none = temp()
  assert.strictEqual(update(none), false)
  assert.strictEqual(fs.existsSync(none), false)
})

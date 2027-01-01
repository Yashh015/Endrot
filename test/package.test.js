const test = require('node:test')
const assert = require('node:assert')
const { build, dependencies } = require('../package.json')

test('the installer packs every file the app asks for, and no tests', () => {
  assert.ok(build.files.includes('src/**'))
  assert.ok(build.files.includes('plugin/hooks/hooks.json'))
  assert.ok(!build.files.some(f => f.startsWith('test')))
  assert.deepStrictEqual(Object.keys(dependencies), ['koffi'])
})

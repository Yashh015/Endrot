const test = require('node:test')
const assert = require('node:assert')
const { STEPS, screenFor, practises, pausePractice } = require('../src/core/onboarding')

test('a new install starts at the feed card', () => {
  assert.strictEqual(screenFor({ step: undefined, setupDone: false }), 'feed')
})

test('an old email step or an unknown one starts at the feed card', () => {
  for (const step of ['email', 'how-1', 'nonsense']) assert.strictEqual(screenFor({ step, setupDone: true }), 'feed')
})

test('an install from before the walkthrough goes straight to the profile', () => {
  assert.strictEqual(screenFor({ step: undefined, setupDone: true }), 'done')
})

test('a saved step is the card that shows', () => {
  for (const step of STEPS) assert.strictEqual(screenFor({ step, setupDone: true }), step)
})

test('only the hands-on cards stand in for Claude', () => {
  assert.deepStrictEqual(STEPS.filter(practises), ['feed', 'demo', 'pause'])
})

test('the pause card wants a pause, then a resume', () => {
  assert.strictEqual(pausePractice(0, false), 0)
  assert.strictEqual(pausePractice(0, true), 1)
  assert.strictEqual(pausePractice(1, true), 1)
  assert.strictEqual(pausePractice(1, false), 2)
  assert.strictEqual(pausePractice(2, true), 2)
})

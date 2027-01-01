// The walkthrough's rules, kept free of Electron so `node --test` can walk every step.
const STEPS = ['feed', 'demo', 'pause', 'connect', 'first', 'done']

// The cards you practise on: there the app window stands in for Claude, so the panel comes out beside it.
const practises = step => ['feed', 'demo', 'pause'].includes(step)

// How far the pause card has got: 0 nothing yet, 1 paused, 2 resumed again.
function pausePractice(count, paused) {
  if (count === 0 && paused) return 1
  if (count === 1 && !paused) return 2
  return count
}

// Which card a start of the app opens at. An install from before the walkthrough has finished setup
// but has no step: it belongs on the profile. Early versions began with an email card, now gone.
function screenFor({ step, setupDone }) {
  if (STEPS.includes(step)) return step
  return step === undefined && setupDone ? 'done' : 'feed'
}

module.exports = { STEPS, screenFor, practises, pausePractice }

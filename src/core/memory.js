// How much the app may keep running. Light mode is for PCs with little memory: one feed at a time,
// closed once it has been hidden a while and loaded again as soon as Claude starts a task.
const LITTLE = 7 * 2 ** 30 // an 8 GB PC reports a little under 8

// choice is what you picked in settings, or undefined to let the PC's memory decide.
const isLight = (choice, totalBytes) => (typeof choice === 'boolean' ? choice : totalBytes < LITTLE)

// live: feeds kept running, the one shown included, so 5 sites never means 5 Chromium renderers.
// Hidden ones are paused and throttled, so they cost memory, not CPU. second: load your second
// favourite before you ask. closeAfter: how long a hidden feed stays, in ms; 0 is for good.
const limits = light => (light
  ? { live: 1, second: false, closeAfter: 5 * 60 * 1000 }
  : { live: 3, second: true, closeAfter: 0 })

module.exports = { isLight, limits }

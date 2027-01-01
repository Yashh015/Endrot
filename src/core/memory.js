// How much the app may keep running. Light mode is for PCs with little memory: one feed at a time,
// closed once it has been hidden a while and loaded again as soon as Claude starts a task.
const LITTLE = 7 * 2 ** 30 // an 8 GB PC reports a little under 8
const PLENTY = 11 * 2 ** 30 // and a 12 GB one a little under 12

// choice is what you picked in settings, or undefined to let the PC's memory decide.
const isLight = (choice, totalBytes) => (typeof choice === 'boolean' ? choice : totalBytes < LITTLE)

// live: feeds kept running, the one shown included. A feed that was closed loads its whole site again,
// which takes seconds, so all five stay where there is room. Hidden ones are paused and throttled.
// second: load your second favourite before you ask. closeAfter: how long a hidden feed stays, in ms;
// 0 is for good.
const limits = (light, totalBytes) => (light
  ? { live: 1, second: false, closeAfter: 5 * 60 * 1000 }
  : { live: totalBytes < PLENTY ? 3 : 5, second: true, closeAfter: 0 })

module.exports = { isLight, limits }

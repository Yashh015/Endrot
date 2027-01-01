// A timer you cancel by calling what it returns. The rules in this folder take it as an argument, so
// tests can hand them a fake clock.
const schedule = (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t) }

module.exports = { schedule }

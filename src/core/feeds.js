// Which feeds to have ready, and when to say a site isn't answering. Free of Electron, like state.js.
const SLOW = 8000 // no answer from a site after this long: say so, rather than leave a blank panel

const remember = (recent, name) => [name, ...recent.filter(n => n !== name)].slice(0, 5)

// Newest first. The list comes from a file, so anything that isn't one of our feeds is dropped.
function startWith(saved, names) {
  const known = Array.isArray(saved) ? saved.filter((n, i) => names.includes(n) && saved.indexOf(n) === i) : []
  return known.length ? known : ['x']
}

// A feed that never got its site, and won't unless we ask again: its load was cancelled, or it failed.
// asked: whether its first load has been sent off. Until then it is only waiting its turn.
const isBlank = ({ asked, loading, url }) => asked && !loading && !url.startsWith('http')

function createSlowWatch(onSlow, schedule) {
  const timers = {}
  const stop = name => { if (timers[name]) timers[name](); delete timers[name] }
  return {
    start(name) { stop(name); timers[name] = schedule(() => { delete timers[name]; onSlow(name) }, SLOW) },
    stop,
  }
}

module.exports = { isBlank, remember, startWith, createSlowWatch }

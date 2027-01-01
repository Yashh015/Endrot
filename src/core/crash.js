// What to do after an error nobody caught. Free of Electron, like the other rules here.
const QUIET = 10 * 60 * 1000 // a second failure sooner than this means a restart doesn't help
const LOG_MAX = 256 * 1024

// lastRestart: when we last restarted after an error, in ms, or undefined for never. A time in the
// future (the clock was set back) counts as recent.
const mayRestart = (lastRestart, now) => lastRestart === undefined || now - lastRestart >= QUIET

// The newest part of the log, at most max bytes, cut at the start of a line.
function trimLog(text, max = LOG_MAX) {
  const bytes = Buffer.from(text)
  if (bytes.length <= max) return text
  const end = bytes.subarray(-max)
  return end.subarray(end.indexOf('\n') + 1).toString()
}

module.exports = { LOG_MAX, mayRestart, trimLog }

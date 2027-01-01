// Zoom, per feed, remembered. Chromium only zooms on Ctrl+wheel or Ctrl+= when a menu or page asks
// it to, and the app has no menu, so the panel does it itself.
const path = require('path')
const { readJson, writeJson } = require('./files')

// Chrome's own zoom steps, so Ctrl+wheel and Ctrl+= / - feel the same as in a browser.
const ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]

// onChange(name, factor) puts a new zoom on the page.
function createZoom({ dir, onChange }) {
  const file = path.join(dir, 'zoom.json')
  const saved = Object.fromEntries(Object.entries(readJson(file, null) || {}).filter(([, factor]) => ZOOMS.includes(factor)))
  const get = name => saved[name] || 1
  const set = (name, factor) => {
    saved[name] = factor
    writeJson(file, saved)
    onChange(name, factor)
  }
  const step = (name, by) => set(name, ZOOMS[Math.min(Math.max(ZOOMS.indexOf(get(name)) + by, 0), ZOOMS.length - 1)])
  // Ctrl+= / Ctrl+- / Ctrl+0, wherever the keyboard is in the panel: in a feed you've clicked
  // into, or still on the bar above it (the panel opens without focus, so that's the usual case).
  const keys = name => (event, input) => {
    if (input.type !== 'keyDown' || !input.control || input.alt) return
    const by = { '=': 1, '+': 1, '-': -1 }[input.key]
    if (by) step(name(), by)
    else if (input.key === '0') set(name(), 1)
    else return
    event.preventDefault()
  }
  return { get, set, step, keys }
}

module.exports = { createZoom }

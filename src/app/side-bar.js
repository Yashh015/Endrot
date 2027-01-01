// The side bar: on or paused at a glance, one click to the feed. It sits where the panel slides in
// from, only beside Claude while the panel is away, and never takes focus from Claude.
const { BrowserWindow, screen } = require('electron')
const { PRELOAD, openPage } = require('./pages')
const { SLIDE_MS } = require('./panel')
const { claudeRect, covers, noFade } = require('./winwatch')

const SIZE = { width: 12, height: 64 } // the clickable strip; the bar itself is drawn in handle.html

// wanted(): whether it may show at all. anywhere(): whether it may show away from Claude's window too,
// which only the walkthrough asks for.
function createSideBar({ workArea, wanted, anywhere, onReady }) {
  const win = new BrowserWindow({
    ...SIZE, type: 'toolbar', // any other type is at least 29 px wide on Windows, which puts the bar off-screen
    frame: false, transparent: true, show: false, focusable: false, skipTaskbar: true, resizable: false,
    alwaysOnTop: true, webPreferences: { preload: PRELOAD },
  })
  noFade(win.getNativeWindowHandle())
  win.webContents.on('did-finish-load', onReady)
  openPage(win.webContents, 'handle.html')

  let timer = null
  const update = () => {
    clearTimeout(timer)
    if (win.isDestroyed()) return
    const area = workArea()
    const place = { x: area.x + area.width - SIZE.width, y: Math.round(area.y + (area.height - SIZE.height) / 2), ...SIZE }
    // Only over Claude's own window: with Claude on another screen, or short of the edge, the strip
    // would cover some other app.
    const onClaude = () => covers(claudeRect(), screen.dipToScreenRect(null, place))
    if (!wanted() || !(anywhere() || onClaude())) { if (win.isVisible()) win.hide(); return }
    if (win.isVisible()) return
    // After the panel has slid out, so the two never overlap.
    timer = setTimeout(() => {
      if (win.isDestroyed()) return
      win.setBounds(place)
      win.showInactive()
    }, SLIDE_MS)
  }
  setInterval(update, 1000) // Claude can be moved or resized while it stays in front

  return {
    update,
    rehang() { win.hide(); update() }, // the screen changed: back in its new place
    send(channel, data) { if (!win.isDestroyed()) win.webContents.send(channel, data) },
  }
}

module.exports = { createSideBar }

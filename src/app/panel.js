// The panel: the window docked to the right of the screen, its size, and how it slides.
const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { readJson, writeJson } = require('./files')
const { PRELOAD, openPage } = require('./pages')
const { noFade } = require('./winwatch')

const ASPECT = 9 / 16 // phone-shaped like the feeds themselves; drag the left edge to change it
const BAR = 36 // height of the tab/banner bar in index.html, level with Claude desktop's header line
const MIN_WIDTH = 320 // narrower than this and the feeds' own layouts break
const BORDER = 1 // the frame index.html draws round the feed
const SLIDE_MS = 180 // slide in/out from the right edge

function createPanel({ dir, background, onResize }) {
  let { workArea } = screen.getPrimaryDisplay() // updated by redock when screens change
  const sizeFile = path.join(dir, 'width.json') // the width you dragged it to last time
  // A damaged file, or a width saved on a bigger screen, must never put the panel off-screen.
  const fit = w => Math.min(Math.max(Math.round(w), MIN_WIDTH), Math.round(workArea.width * 0.6))
  const saved = readJson(sizeFile, null)
  let width = fit(Number.isFinite(saved) ? saved : workArea.height * ASPECT)

  // Where its left edge sits when it is out, and when it is away.
  const left = () => workArea.x + workArea.width - width
  const right = () => workArea.x + workArea.width

  const win = new BrowserWindow({
    x: left(), y: workArea.y, width, height: workArea.height, minWidth: MIN_WIDTH,
    frame: false, show: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: background,
    webPreferences: { preload: PRELOAD, autoplayPolicy: 'no-user-gesture-required' },
  })
  noFade(win.getNativeWindowHandle())
  openPage(win.webContents, 'index.html')
  win.on('resize', onResize)
  win.on('resized', () => {
    width = win.getSize()[0]
    writeJson(sizeFile, width)
  })

  // Slides from wherever it is now, so a show during a hide (or the reverse) turns round smoothly.
  // Every move re-states the size: at 125% scaling setPosition alone rounds the width
  // a pixel or two each frame, and a slide is ~10 frames, so the panel grew past the screen edge.
  const place = x => win.setBounds({ x, y: workArea.y, width, height: workArea.height })
  let slide = null
  const slideTo = (to, done) => {
    clearInterval(slide)
    const from = win.getPosition()[0]
    const start = Date.now()
    slide = setInterval(() => {
      if (win.isDestroyed()) return clearInterval(slide)
      const t = Math.min(1, (Date.now() - start) / SLIDE_MS)
      place(Math.round(from + (to - from) * (1 - (1 - t) ** 3))) // ease-out
      if (t === 1) { clearInterval(slide); if (done) done() }
    }, 16)
  }

  return {
    win, left, right,
    workArea: () => workArea,
    // The part under the tab bar, where feeds and the menu go.
    area() {
      const [w, h] = win.getContentSize()
      return { x: BORDER, y: BAR, width: w - 2 * BORDER, height: h - BAR - BORDER }
    },
    slideIn() {
      if (!win.isVisible()) { place(right()); win.showInactive() } // never steal focus from Claude
      slideTo(left())
    },
    slideOut(done) { slideTo(right(), () => { win.hide(); done() }) }, // hiding hands focus back to Claude
    // Following Claude out and back is instant, no slide and no fade: copying Claude's own
    // minimise animation looked a beat slow, so the panel is gone the moment Claude starts to go.
    hideNow() { clearInterval(slide); win.hide() },
    showNow() { clearInterval(slide); place(left()); win.showInactive() },
    // A screen unplugged, resized or rescaled: dock to the primary one again, at a width that fits it.
    redock() {
      workArea = screen.getPrimaryDisplay().workArea
      width = fit(width)
      clearInterval(slide)
      place(win.isVisible() ? left() : right())
    },
  }
}

module.exports = { createPanel, SLIDE_MS }

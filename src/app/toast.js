// The on/paused message, bottom right of the screen you are on. It never takes focus or clicks,
// so whatever you were doing carries on underneath.
const { BrowserWindow, screen } = require('electron')
const { schedule } = require('../core/schedule')
const { createToast } = require('../core/status')
const { PRELOAD, openPage } = require('./pages')
const { noFade } = require('./winwatch')

const SIZE = { width: 320, height: 68 }
const GAP = 16
const FADE = 150 // matches toast.html

// show(message, ms) from core/status.js, drawn in a window made for the first message.
function createToastWindow() {
  let win = null
  let ready = null
  let gone = null

  const make = () => {
    win = new BrowserWindow({
      ...SIZE, frame: false, transparent: true, show: false, focusable: false,
      skipTaskbar: true, resizable: false, alwaysOnTop: true, webPreferences: { preload: PRELOAD },
    })
    win.setAlwaysOnTop(true, 'screen-saver') // above the panel, which is on top itself
    win.setIgnoreMouseEvents(true)
    noFade(win.getNativeWindowHandle()) // the card does its own fade
    ready = new Promise(done => win.webContents.once('did-finish-load', done))
    openPage(win.webContents, 'toast.html')
  }

  return createToast({
    show(message) {
      if (!win) make()
      ready.then(() => {
        if (win.isDestroyed()) return
        clearTimeout(gone) // a message during the last one's fade-out must not be hidden with it
        const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
        win.setBounds({ x: workArea.x + workArea.width - SIZE.width - GAP, y: workArea.y + workArea.height - SIZE.height - GAP, ...SIZE })
        win.showInactive()
        win.webContents.send('toast', message)
      })
    },
    hide() {
      if (!win || win.isDestroyed()) return
      win.webContents.send('toast', null)
      gone = setTimeout(() => { if (!win.isDestroyed()) win.hide() }, FADE)
    },
  }, schedule)
}

module.exports = { createToastWindow }

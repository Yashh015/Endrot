// The Endrot window: the walkthrough and settings, whether or not Claude is open.
// Made on first open; its × only hides it, as the app keeps running in the tray, ready for Claude.
const { BrowserWindow } = require('electron')
const { PRELOAD, openPage } = require('./pages')
const { hwndOf } = require('./winwatch')

function createAppWindow({ icon, isQuitting, onReady, onShow, onHide, onFocus }) {
  let win = null
  const get = () => (win && !win.isDestroyed() ? win : null)

  return {
    get,
    open() {
      if (get()) { win.show(); win.focus(); return }
      win = new BrowserWindow({
        width: 460, height: 760, minWidth: 380, minHeight: 600, title: 'Endrot', icon,
        backgroundColor: '#191919', show: false, webPreferences: { preload: PRELOAD },
      })
      win.webContents.on('did-finish-load', onReady)
      win.once('ready-to-show', () => win.show())
      win.on('show', onShow)
      win.on('focus', onFocus)
      win.on('hide', onHide)
      win.on('minimize', onHide)
      win.on('close', event => { if (!isQuitting()) { event.preventDefault(); win.hide() } })
      openPage(win.webContents, 'app.html')
    },
    isUp: () => Boolean(get()) && win.isVisible() && !win.isMinimized(),
    isFocused: () => Boolean(get()) && win.isFocused(),
    owns: hwnd => Boolean(get()) && hwnd === hwndOf(win.getNativeWindowHandle()),
    send(channel, data) { get()?.webContents.send(channel, data) },
  }
}

module.exports = { createAppWindow }

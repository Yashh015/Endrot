// The tray icon: yellow when on, grey while paused, with the few things you may want from anywhere.
const { Menu, Tray, nativeImage } = require('electron')
const { logoBitmap } = require('../core/icon')

const image = paused => nativeImage.createFromBitmap(logoBitmap(32, paused), { width: 32, height: 32, scaleFactor: 2 })
const logo = image(false)
const pausedLogo = image(true)
let tray = null // kept at module level: a tray held only by a closure is garbage-collected and vanishes

function createTray({ offSwitch, onOpen, onToggle, onQuit }) {
  tray = new Tray(logo)
  tray.on('click', onOpen)
  return {
    // status comes from core/status.js; hasKey: whether Windows gave us the shortcut.
    update(status, hasKey) {
      tray.setImage(status.on ? logo : pausedLogo)
      tray.setToolTip(status.tooltip)
      tray.setContextMenu(Menu.buildFromTemplate([
        { label: status.state, enabled: false },
        { type: 'separator' },
        { label: 'Open Endrot', click: onOpen },
        // Shown beside the item only: main.js registers the shortcut itself.
        { label: status.action, click: onToggle, ...(hasKey && { accelerator: offSwitch, registerAccelerator: false }) },
        { label: 'Quit', click: onQuit },
      ]))
    },
  }
}

module.exports = { createTray, logo }

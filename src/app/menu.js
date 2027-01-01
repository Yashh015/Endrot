// The menu behind the round button: a clear page over the feed, so the feed stays in sight behind it.
// Made the first time you open it: most days nobody does, and a page costs memory just sitting there.
const { WebContentsView } = require('electron')
const { PRELOAD, openPage } = require('./pages')

function createMenu({ win, layout, keys, onReady }) {
  let view = null
  let open = false

  const make = () => {
    view = new WebContentsView({ webPreferences: { preload: PRELOAD } })
    view.setBackgroundColor('#00000000')
    view.webContents.on('before-input-event', keys)
    view.webContents.on('did-finish-load', () => { onReady(); view.webContents.send('menu-open', open) })
    openPage(view.webContents, 'menu.html')
  }

  const set = on => {
    if (on === open) return
    open = on
    if (open) {
      if (!view) make()
      win.contentView.addChildView(view) // last, so on top of the feed
      layout()
      view.webContents.focus() // or Esc would go to the feed
    } else {
      win.contentView.removeChildView(view)
      if (win.isFocused()) win.webContents.focus() // back to the menu button, but never out of Claude
    }
    for (const page of [win.webContents, view.webContents]) page.send('menu-open', open)
  }

  return {
    toggle: () => set(!open),
    close: () => set(false),
    layout: area => view?.setBounds(area),
    send(channel, data) { if (view && !view.webContents.isDestroyed()) view.webContents.send(channel, data) },
  }
}

module.exports = { createMenu }

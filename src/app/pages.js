// The app's own pages (src/pages): how they load, and what they may never do.
const { shell } = require('electron')
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { lock } = require('../core/guard')
const { isWebLink } = require('../core/links')

const PRELOAD = path.join(__dirname, '..', 'preload.js')
const CRASH_TRIES = 3

// The built app switches off file:// pages' extra powers (grantFileProtocolExtraPrivileges fuse),
// which leaves a loadFile page blank. Handing over the HTML itself needs no file access at all.
const pageUrl = name => 'data:text/html;charset=utf-8,' +
  encodeURIComponent(lock(fs.readFileSync(path.join(__dirname, '..', 'pages', name), 'utf8'), crypto.randomBytes(16).toString('hex')))

const openOutside = url => { if (isWebLink(url)) shell.openExternal(url).catch(() => {}) }

// Our pages never navigate: a dropped link or a stray script would otherwise load another site with
// the companion bridge (settings, Claude's hooks) still attached.
function openPage(contents, name) {
  contents.on('will-navigate', event => event.preventDefault())
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const load = () => { if (!contents.isDestroyed()) contents.loadURL(pageUrl(name)).catch(() => {}) }
  let crashes = 0
  contents.on('render-process-gone', () => { if (++crashes <= CRASH_TRIES) setTimeout(load, 1000) })
  load()
}

module.exports = { PRELOAD, openPage, openOutside }

// Errors nobody caught: written to a file on this PC, never sent anywhere, and the app starts again
// once. Failing again soon after, it says so and stops, so it can never restart in a loop.
const { app, dialog } = require('electron')
const fs = require('fs')
const path = require('path')
const { mayRestart } = require('../core/crash')
const { appendLog, readJson, writeJson } = require('./files')

// quiet: print the last message instead of showing it (the smoke test).
function catchErrors({ dir, isQuitting, quiet }) {
  const file = path.join(dir, 'error.log')
  const stamp = path.join(dir, 'restarted.json')

  const log = (what, error) => appendLog(file, `${new Date().toISOString()} v${app.getVersion()} ${what}: ${error?.stack || error}\n`)

  // app.exit() skips will-quit, so whatever must be let go of first is handed over here. Windows still
  // calling into an app that is closing crashes it on the way out, and then it never starts again.
  let letGo = () => {}
  const exit = () => { try { letGo() } catch {} app.exit(1) }

  let failing = false
  const fail = error => {
    log('Error', error)
    if (failing || isQuitting()) return
    failing = true
    const now = Date.now()
    const again = mayRestart(readJson(stamp, undefined), now)
    if (again) writeJson(stamp, now)
    // Only if the time was really kept: on a full disk, say, every start would look like the first.
    if (again && readJson(stamp, undefined) === now) {
      app.relaunch()
      return exit()
    }
    log('Not restarting', 'it failed again soon after a restart')
    const message = `Endrot had a problem and closed. Details are in error.log, in ${dir}`
    if (quiet) console.error(message)
    else dialog.showErrorBox('Endrot', message)
    exit()
  }

  process.on('uncaughtException', fail)
  process.on('unhandledRejection', error => log('Promise', error))
  app.on('child-process-gone', (_, { type, reason, exitCode }) => {
    if (reason !== 'clean-exit' && reason !== 'killed') log('Helper process', `${type} ${reason} ${exitCode}`)
  })

  return { fail, beforeExit(act) { letGo = act }, file, any: () => fs.existsSync(file) }
}

module.exports = { catchErrors }

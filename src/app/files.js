// The small files in the app's data folder: your choices and the error log. Reading or writing one never stops the app.
const fs = require('fs')
const path = require('path')
const { LOG_MAX, trimLog } = require('../core/crash')

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return fallback }
}

// Beside it, then swapped in: a crash or a full disk halfway can't leave half a file.
function writeJson(file, value) {
  try {
    fs.writeFileSync(file + '.tmp', JSON.stringify(value))
    fs.renameSync(file + '.tmp', file)
  } catch {}
}

// Makes the folder too: on a new install the first error can come before Electron has made it.
function appendLog(file, text) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, text)
    // Down to half, so a repeating error doesn't rewrite the whole file every time.
    if (fs.statSync(file).size > LOG_MAX) fs.writeFileSync(file, trimLog(fs.readFileSync(file, 'utf8'), LOG_MAX / 2))
  } catch {}
}

module.exports = { appendLog, readJson, writeJson }

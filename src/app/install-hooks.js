// Writes our hooks into Claude Code's settings.json, and takes them out again: the Connect and
// Disconnect buttons. Keeps every other setting and hook. Safe to re-run: old entries of ours (found
// by port) are replaced. Not needed when the plugin is on, or every hook would fire twice.
const fs = require('fs')
const os = require('os')
const path = require('path')

const PORT = 47321

// plugin/hooks/hooks.json is the one definition of the hooks, so this copy never drifts from it.
const pluginHooks = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'plugin', 'hooks', 'hooks.json'), 'utf8')).hooks

// Our plugin, under the app's name now and the one it had before 0.2.0.
const PLUGINS = ['endrot@endrot', 'true-brainrot@true-brainrot']
const ours = group => JSON.stringify(group).includes(`127.0.0.1:${PORT}`)

function strip(settings) {
  const hooks = {}
  for (const [event, groups] of Object.entries(settings.hooks || {})) {
    const kept = groups.filter(g => !ours(g))
    if (kept.length) hooks[event] = kept
  }
  return hooks
}

function merge(settings) {
  const hooks = strip(settings)
  for (const [event, groups] of Object.entries(pluginHooks()))
    hooks[event] = [...(hooks[event] || []), ...groups]
  return { ...settings, hooks }
}

const FILE = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'settings.json')
const parse = text => JSON.parse(text.replace(/^\uFEFF/, '')) || {} // Notepad can save a mark at the start
// Beside it, then swapped in: a crash or a full disk halfway can't leave Claude with half a file.
function write(file, settings) {
  const to = fs.existsSync(file) ? fs.realpathSync(file) : file // a linked settings file stays a link
  fs.writeFileSync(to + '.tmp', JSON.stringify(settings, null, 2) + '\n')
  try { fs.renameSync(to + '.tmp', to) } catch (error) { fs.rmSync(to + '.tmp', { force: true }); throw error }
}

function install(file = FILE) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '{}'
  const settings = merge(parse(text)) // a broken file throws here, before anything is written
  // The backup is taken once: a re-run must not replace your original with an already-edited copy.
  if (fs.existsSync(file) && !fs.existsSync(file + '.bak')) fs.writeFileSync(file + '.bak', text)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  write(file, settings)
}

// Someone already connected gets the hooks this version ships. True if the file was changed; a file we
// can't read or write is left as it is, and Connect says so when you next press it.
function update(file = FILE) {
  try {
    const settings = parse(fs.readFileSync(file, 'utf8'))
    if (!ours(settings.hooks || {})) return false
    const updated = merge(settings)
    if (JSON.stringify(updated.hooks) === JSON.stringify(settings.hooks)) return false
    write(file, updated)
    return true
  } catch { return false }
}

function remove(file = FILE) {
  if (!fs.existsSync(file)) return
  const { hooks, ...settings } = parse(fs.readFileSync(file, 'utf8'))
  if (!hooks) return
  const kept = strip({ hooks })
  write(file, Object.keys(kept).length ? { ...settings, hooks: kept } : settings)
}

// How Claude reaches the app now: our hooks, or the plugin. Neither when the file can't be read.
function linked(file = FILE) {
  let settings = {}
  try { settings = parse(fs.readFileSync(file, 'utf8')) } catch {}
  return { hooks: ours(settings.hooks || {}), plugin: PLUGINS.some(name => settings.enabledPlugins?.[name] === true) }
}

module.exports = { PORT, merge, install, update, remove, linked }

if (require.main === module) {
  install(process.argv[2])
  console.log('Hooks installed. New Claude sessions will use them.')
}

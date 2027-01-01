// Starts the real app in throwaway folders and checks that it works. Needs Windows and a desktop.
// `npm run smoke` runs every check; `npm run smoke -- light` only those with that word in the name.
// SMOKE_APP=dist/win-unpacked/resources/app.asar checks the packed files instead of the folder.
// It never touches your own copy: its own port, its own data, its own Claude settings.
const { execFileSync, spawn } = require('child_process')
const assert = require('node:assert')
const fs = require('fs')
const net = require('net')
const os = require('os')
const path = require('path')

const LIMIT = 180_000
const running = new Set() // so a run that takes too long leaves nothing behind
const sleep = ms => new Promise(done => setTimeout(done, ms))

// The app and every helper process it started, and nothing else.
function killTree(child) {
  try { execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) } catch {} // gone already
}

async function until(what, check, ms = 40_000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const value = await Promise.resolve().then(check).catch(() => null)
    if (value) return value
    await sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const freePort = () => new Promise(done => {
  const server = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    server.close(() => done(port))
  })
})

// One running copy of the app. `prefs` is the saved choices it starts with, `files` what else is in its
// data folder (null makes a folder), `env` any extra switches.
async function launch({ prefs, files = {}, env } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'endrot-smoke-'))
  const data = path.join(dir, 'data')
  fs.mkdirSync(data)
  if (prefs) fs.writeFileSync(path.join(data, 'prefs.json'), JSON.stringify(prefs))
  for (const [name, text] of Object.entries(files)) text === null ? fs.mkdirSync(path.join(data, name)) : fs.writeFileSync(path.join(data, name), text)
  const [port, debug] = [await freePort(), await freePort()]
  const child = spawn(require('electron'), [process.env.SMOKE_APP || '.', `--remote-debugging-port=${debug}`], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, ENDROT_DATA: data, ENDROT_PORT: String(port), CLAUDE_CONFIG_DIR: path.join(dir, 'claude'), ...env },
  })
  running.add(child)
  let stderr = ''
  child.stderr.on('data', text => { stderr += text })
  child.stdout.resume()
  const exited = new Promise(done => child.once('exit', code => done(code)))

  const pages = () => fetch(`http://127.0.0.1:${debug}/json/list`, { signal: AbortSignal.timeout(2000) }).then(r => r.json())
  const self = {
    data, child, exited, pages,
    stderr: () => stderr,
    hook: name => fetch(`http://127.0.0.1:${port}/${name}`, { method: 'POST', signal: AbortSignal.timeout(5000) }),
    // Runs a line of script in one of the app's pages and gives back its value.
    async run(page, expression) {
      const socket = new WebSocket(page.webSocketDebuggerUrl)
      const late = sleep(3000).then(() => { socket.close(); throw new Error('The page did not answer') })
      late.catch(() => {})
      await Promise.race([late, new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail })])
      const answer = new Promise(done => { socket.onmessage = event => done(JSON.parse(event.data)) })
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
      const { result } = await Promise.race([late, answer])
      socket.close()
      return result.result.value
    },
    appPage: () => until('the app window', async () => (await pages()).find(p => p.title === 'Endrot')),
    // The panel's own page: the one with the tab bar.
    panel: () => until('the panel', async () => {
      for (const p of await pages()) if (p.url.startsWith('data:') && await self.run(p, "Boolean(document.querySelector('[data-tab]'))")) return p
    }),
    async stop() {
      if (child.exitCode === null) { killTree(child); await exited }
      running.delete(child)
      // Its helper processes let go of the folder a moment later. One left behind is only clutter.
      await until('the temp folder to go', () => { fs.rmSync(dir, { recursive: true, force: true }); return true }).catch(error => console.warn(error.message))
    },
  }
  return self
}

const SCENARIOS = {
  async 'a new install opens at the feed card and hears Claude'() {
    const app = await launch()
    try {
      const page = await app.appPage()
      await until('the first card', async () => await app.run(page, "document.querySelector('h1')?.textContent") === 'Pick your feed')
      for (const name of ['prompt', 'stop', 'attention']) assert.strictEqual((await app.hook(name)).status, 204)
      await sleep(1000)
      assert.strictEqual(app.child.exitCode, null, 'the app is still running')
      assert.doesNotMatch(app.stderr(), /Uncaught|UnhandledPromise|TypeError|ReferenceError/)
    } finally { await app.stop() }
  },

  async 'an update keeps your setup and drops the old email file'() {
    const app = await launch({ prefs: { setupDone: true, step: 'done', recent: ['youtube'] }, files: { 'account.bin': 'old' } })
    try {
      await app.run(await app.panel(), 'companion.openApp()')
      const page = await app.appPage()
      await until('the settings', async () => await app.run(page, "document.querySelectorAll('[role=switch]').length") > 0)
      assert.ok(!fs.existsSync(path.join(app.data, 'account.bin')))
    } finally { await app.stop() }
  },

  async 'an app paused last time starts paused, and can be resumed'() {
    // The old email file can't be deleted here, as if another program held it: that must not matter.
    const app = await launch({ prefs: { setupDone: true, step: 'done', paused: true }, files: { 'account.bin': null } })
    try {
      const panel = await app.panel()
      await until('the paused menu button', () => app.run(panel, "document.getElementById('me').classList.contains('paused')"))
      await app.run(panel, 'companion.togglePause()')
      await until('it to resume', () => app.run(panel, "!document.getElementById('me').classList.contains('paused')"))
    } finally { await app.stop() }
  },

  async 'light mode lets a hidden feed go and brings it back when Claude starts'() {
    const app = await launch({ prefs: { setupDone: true, step: 'done', recent: ['youtube'], light: true }, env: { ENDROT_CLOSE_AFTER: '6000' } })
    const feeds = async () => (await app.pages()).filter(p => p.type === 'page' && !p.url.startsWith('data:'))
    try {
      await until('the feed to start', async () => (await feeds()).length === 1)
      await until('the feed to close', async () => (await feeds()).length === 0)
      await app.hook('prompt')
      await until('the feed to come back', async () => (await feeds()).length === 1)
    } finally { await app.stop() }
  },

  async 'an app that fails on every start restarts once, then stops'() {
    const app = await launch({ prefs: { setupDone: true, step: 'done' }, env: { ENDROT_CRASH: '1' } })
    const log = () => { try { return fs.readFileSync(path.join(app.data, 'error.log'), 'utf8') } catch { return '' } }
    try {
      assert.strictEqual(await app.exited, 1, 'it closes cleanly, or Windows never starts it again')
      await until('it to give up', () => log().includes('Not restarting'))
      await sleep(4000) // long enough for a third start to show itself
      assert.strictEqual(log().split('Smoke test crash').length - 1, 2, log())
      await assert.rejects(app.pages(), 'nothing is running any more')
    } finally { await app.stop() }
  },
}

module.exports = { launch, until, sleep }

if (require.main === module) {
  const timer = setTimeout(() => { 
    console.error('Smoke test took too long')
    for (const child of running) killTree(child)
    process.exit(1)
  }, LIMIT)
  const waiting = Object.entries(SCENARIOS).filter(([name]) => name.includes(process.argv[2] || ''))
  const lane = async () => {
    while (waiting.length) {
      const [name, run] = waiting.shift()
      const start = Date.now()
      try { await run(); console.log(`ok   ${name} (${Date.now() - start} ms)`) }
      catch (error) { console.error(`FAIL ${name}\n${error.stack}`); process.exitCode = 1 }
    }
  }
  // Two copies at a time: more would slow each other down enough to fail on time.
  Promise.all([lane(), lane()]).then(() => clearTimeout(timer))
}

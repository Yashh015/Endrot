// Endrot: a feed panel that slides in while Claude works and steps aside when it needs you.
// This file only starts the parts and connects them. The rules are in core/, the windows in app/.
const { app, Menu, screen, globalShortcut, ipcMain, powerMonitor, dialog, nativeTheme, shell } = require('electron')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { catchErrors } = require('./app/errors')

// Switches for the smoke test, which runs beside your own copy; the installed app ignores them.
const TEST = app.isPackaged ? {} : { data: process.env.ENDROT_DATA, port: Number(process.env.ENDROT_PORT), closeAfter: Number(process.env.ENDROT_CLOSE_AFTER), crash: process.env.ENDROT_CRASH }
// Electron names the data folder after productName, so the rename from Scroll Companion would log
// everyone out of X and Instagram. Keep the original folder. Must run before the lock below.
// `npm start` has its own: logins are only encrypted in the built app, so it must not save any for it.
const dir = TEST.data || path.join(app.getPath('appData'), app.isPackaged ? 'scroll-companion' : 'scroll-companion-dev')
app.setPath('userData', dir)

// Before the other parts load, so an error in any of them is caught too.
let quitting = false
const errors = catchErrors({ dir, isQuitting: () => quitting, quiet: Boolean(TEST.data) })
if (TEST.crash) setTimeout(() => { throw new Error('Smoke test crash') }, 1000)

const { isLight, limits } = require('./core/memory')
const { screenFor } = require('./core/onboarding')
const { schedule } = require('./core/schedule')
const { createCompanion } = require('./core/state')
const { createPress, heldMs, keyTaken, statusOf } = require('./core/status')
const { createAppWindow } = require('./app/app-window')
const { createClaudeLink } = require('./app/claude-link')
const { createFeedSession } = require('./app/feed-session')
const { BG, createFeedViews } = require('./app/feed-views')
const { readJson, writeJson } = require('./app/files')
const { startHookServer } = require('./app/hook-server')
const { PORT, remove } = require('./app/install-hooks')
const { createMenu } = require('./app/menu')
const { openOutside } = require('./app/pages')
const { createPanel } = require('./app/panel')
const { createSideBar } = require('./app/side-bar')
const { createToastWindow } = require('./app/toast')
const { createTray, logo } = require('./app/tray')
const { createWalkthrough } = require('./app/walkthrough')
const { keyboardDelay, watchClaude } = require('./app/winwatch')

const port = TEST.port || PORT
const PRIVACY_URL = 'https://yashh015.github.io/Endrot/privacy.html'
const OFF_SWITCH = 'Ctrl+Alt+F'
const OPEN_KEY = 'Ctrl+Q' // open the feed yourself; press again to close it. Taken only while Claude is in front
const IDLE_AFTER = 15 // seconds without mouse or keyboard before the feed may pop up

// The uninstaller runs this: take our entries out of Claude's settings, open nothing.
if (process.argv.includes('--disconnect')) { try { remove() } catch {} app.exit(0); return }

// A second copy would find the port busy; let the first one win.
// quit() is async, so return too or the rest of this file still runs.
if (!app.requestSingleInstanceLock()) { app.quit(); return }

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark' // X and Instagram follow it, so the feeds match Claude's dark panes
  // Electron's default menu is invisible on a frameless window but its shortcuts still fire:
  // Ctrl+W, pressed out of browser habit while scrolling, closed the window and quit the app.
  Menu.setApplicationMenu(null)

  // Your choices. setupDone: the app window opens by itself only on the first start after installing.
  const prefsFile = path.join(dir, 'prefs.json')
  const prefs = { openAtLogin: true, setupDone: false, paused: false, handle: true, worked: false, ...readJson(prefsFile, {}) }
  const save = () => writeJson(prefsFile, prefs)
  prefs.step = screenFor(prefs)
  if (prefs.step === 'pause') prefs.paused = false // quit mid-practice: setup never leaves it paused
  // Early versions kept your email here. There are no accounts any more, so it goes.
  try { fs.rmSync(path.join(dir, 'account.bin'), { force: true }) } catch {} // in use: next time

  let hasKey = false // whether Windows gave us OFF_SWITCH; another program may hold it
  const status = () => statusOf(companion.isEnabled(), hasKey)

  // The panel and what is in it.
  const layout = () => {
    const area = panel.area()
    for (const part of [views, menu, walkthrough]) part.layout(area)
  }
  const feed = createFeedSession({ dir, parent: () => panel.win, onLogins: () => sendSettings() })
  const panel = createPanel({ dir, background: BG, onResize: layout })
  const { win } = panel
  const toPanel = (channel, data) => { if (!win.isDestroyed()) win.webContents.send(channel, data) }
  const light = () => isLight(prefs.light, os.totalmem())
  const allowed = () => ({ ...limits(light(), os.totalmem()), ...(TEST.closeAfter && { closeAfter: TEST.closeAfter }) })
  const views = createFeedViews({
    win, feed, dir, layout, limits: allowed(), send: toPanel, recent: prefs.recent,
    onRecent: recent => { prefs.recent = recent; save() },
  })
  const menu = createMenu({ win, layout, keys: views.zoomKeys(), onReady: () => sendSettings() })
  win.webContents.on('before-input-event', views.zoomKeys())
  win.webContents.on('did-finish-load', () => { views.announce(); sendSettings() })
  win.on('blur', menu.close)
  const showTab = name => { menu.close(); views.show(name) }

  // When the panel comes and goes. Leaving it, however that happens, stops the video and saves logins.
  const away = () => { views.setSound(); views.hidden() }
  const leave = () => { menu.close(); views.pauseAll(); feed.save() }
  const companion = createCompanion({
    show() { views.prepare(); toPanel('alert', null); panel.slideIn(); views.setSound() },
    alert(kind) { views.pauseAll(); toPanel('alert', kind) },
    hide() { leave(); panel.slideOut(away) },
    leave() { leave(); panel.hideNow(); away() },
    back() { views.prepare(); panel.showNow(); views.setSound() },
    changed: () => sideBar.update(),
    demoDone: () => walkthrough.demoDone(),
    cameByItself: () => walkthrough.cameByItself(),
    isIdle: () => powerMonitor.getSystemIdleTime() >= IDLE_AFTER, // planning = typing/reading, so it stays away
  }, schedule)

  // The windows around it.
  const link = createClaudeLink({ changed: () => sendSettings() })
  const appWindow = createAppWindow({
    icon: logo, isQuitting: () => quitting,
    onReady: () => { sendSettings(); feed.checkLogins() },
    onShow: () => walkthrough.makeRoom(),
    onHide: () => walkthrough.stop(),
    onFocus: link.check, // Claude's settings can change behind our back
  })
  const openApp = () => { menu.close(); appWindow.open() }
  const walkthrough = createWalkthrough({
    prefs, save, companion, panel, views, logins: feed.logins, appWindow, layout, showTab,
    resume: () => { if (!companion.isEnabled()) setPaused() },
    recount: now => present(now), changed: () => sendSettings(),
  })
  const sideBar = createSideBar({
    workArea: panel.workArea, onReady: () => sendSettings(),
    wanted: () => prefs.handle === true && companion.handleVisible(),
    anywhere: () => walkthrough.practising() && appWindow.isFocused(),
  })
  const toast = createToastWindow()
  const tray = createTray({ offSwitch: OFF_SWITCH, onOpen: openApp, onToggle: () => togglePause(), onQuit: () => app.quit() })

  // One message for every page: each draws the part it needs.
  const sendSettings = () => {
    const settings = {
      ...walkthrough.state(), ...link.state(), hasKey,
      paused: !companion.isEnabled(), state: status().state,
      openAtLogin: prefs.openAtLogin === true, handle: prefs.handle === true, light: light(),
      errorLog: errors.any(), logins: feed.logins(), loggedIn: feed.logins().length > 0,
    }
    toPanel('settings', settings)
    for (const part of [menu, sideBar, appWindow]) part.send('settings', settings)
  }
  const refreshStatus = () => { tray.update(status(), hasKey); sendSettings() }
  // Every way of pausing comes through here, so the tray, the app window and the saved choice agree.
  const setPaused = () => {
    prefs.paused = !companion.toggleEnabled()
    walkthrough.paused(prefs.paused)
    save()
    refreshStatus()
  }
  const togglePause = () => { setPaused(); toast.show(status()) }

  // Only the installed app starts with Windows: `npm start` would take over its entry.
  const loginItem = () => {
    if (!app.isPackaged) return
    app.setLoginItemSettings({ name: 'Endrot', openAtLogin: prefs.openAtLogin === true })
    app.setLoginItemSettings({ name: 'True Brainrot', openAtLogin: false }) // its name before 0.2.0
  }

  // What the pages may ask for (preload.js).
  const setting = {
    openAtLogin(on) { prefs.openAtLogin = on; save(); loginItem() },
    handle(on) { prefs.handle = on; save(); sideBar.update() },
    light(on) { prefs.light = on; save(); views.setLimits(allowed()) },
    paused(on) { if (on === companion.isEnabled()) setPaused() },
  }
  const asks = {
    tab: showTab,
    warm: views.warm,
    reload: views.reload,
    'zoom-reset': views.resetZoom,
    menu: menu.toggle,
    'menu-close': menu.close,
    'open-feed': () => companion.open(),
    'open-app': openApp,
    'open-privacy': () => openOutside(PRIVACY_URL),
    'open-errors': () => shell.showItemInFolder(errors.file),
    snooze: companion.snooze,
    minimise: companion.close,
    demo: walkthrough.demo,
    'pick-feed': walkthrough.pick,
    connect: on => link.connect(on === true),
    'toggle-pause': togglePause,
    'set-setting'(key, value) {
      if (key === 'step') walkthrough.setStep(value)
      else if (Object.hasOwn(setting, key)) setting[key](value === true)
      sendSettings()
    },
  }
  for (const [channel, act] of Object.entries(asks)) ipcMain.on(channel, (_, ...args) => act(...args))

  // Alt+F4 or any other window close just puts the panel away; only the tray Quit, the busy-port
  // message or Windows shutting down quits.
  app.on('before-quit', () => { quitting = true })
  win.on('session-end', () => { quitting = true }) // log off / restart: never hold Windows up
  win.on('close', event => { if (!quitting) { event.preventDefault(); companion.close() } })
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, () => { panel.redock(); sideBar.rehang() })

  startHookServer({
    port,
    onHook(name) {
      link.heard()
      if (name === 'prompt' && companion.isEnabled()) views.prepare() // the feed gets the 5 s before it shows to load
      companion.event(name)
    },
    onError(error) {
      dialog.showErrorBox('Endrot', `Can't listen on port ${port}: ${error.message}`)
      app.quit()
    },
  })

  // The feed belongs to Claude: switch to another app, minimise Claude or close it to the
  // tray, and the panel steps out of sight at once; come back and it returns.
  // The app window counts as "not Claude", so the panel never covers it, except while you practise.
  // Ctrl+Q is held only while Claude or the panel is in front, so every other app keeps its own Ctrl+Q.
  const present = now => {
    if (!now) globalShortcut.unregister(OPEN_KEY)
    else if (!globalShortcut.isRegistered(OPEN_KEY)) globalShortcut.register(OPEN_KEY, () => companion.toggleOpen())
    companion.setPresent(now)
  }
  const stopWatching = watchClaude(present, hwnd => !walkthrough.practising() && appWindow.owns(hwnd))
  errors.beforeExit(stopWatching)
  app.on('will-quit', () => { stopWatching(); feed.save(); globalShortcut.unregisterAll() })

  if (prefs.paused === true) companion.toggleEnabled() // paused last time: stay paused until you resume
  views.prepare()
  sideBar.update()
  hasKey = globalShortcut.register(OFF_SWITCH, createPress(togglePause, Date.now, heldMs(keyboardDelay())))
  refreshStatus()
  if (!hasKey) toast.show(keyTaken(companion.isEnabled()), 6000)
  loginItem()

  // Starting Endrot again (Start menu, a desktop shortcut) while it already runs opens its window.
  app.on('second-instance', openApp)
  // Right after installing, the first start opens the window so you can set it up. From then on it
  // opens only when you ask: tray icon, Start menu, or the panel's menu.
  if (!prefs.setupDone) {
    openApp()
    prefs.setupDone = true
    save()
  }
}).catch(errors.fail)

// The feeds themselves: which are running, which one shows, and what happens when a site is slow,
// blocked or crashes.
const { WebContentsView } = require('electron')
const { createSlowWatch, isBlank, remember, startWith } = require('../core/feeds')
const { schedule } = require('../core/schedule')
const { createZoom } = require('./zoom')

const SITES = {
  x: 'https://x.com',
  instagram: 'https://www.instagram.com',
  youtube: 'https://www.youtube.com/shorts', // vertical, like the panel
  reddit: 'https://www.reddit.com',
  telegram: 'https://web.telegram.org/k/', // the K client: much lighter than A
}
const NAMES = Object.keys(SITES)
const BG = '#1f1f1f' // Claude desktop's pane colour, so a slow page load never flashes white
const RETRY = 3000 // before a feed that failed or crashed is loaded again
const CRASH_TRIES = 3 // reloads after a feed page crashes, before it waits for the Reload button

const pause = view => view?.webContents.executeJavaScript("document.querySelectorAll('video,audio').forEach(v => v.pause())").catch(() => {})

// feed: the shared session (feed-session.js). recent: the feeds you used, newest first; onRecent saves it.
// limits: what may stay running (core/memory.js). send(channel, data) talks to the panel's own page; layout() sizes everything in the panel.
function createFeedViews({ win, feed, dir, recent: saved, onRecent, limits, send, layout }) {
  const views = {}
  let live = [] // running feeds, most recent first
  let used = startWith(saved, NAMES)
  let current = used[0]
  const crashes = {} // since the site last loaded
  const slow = new Set()
  const asked = new WeakSet() // pages whose first load has been sent off
  let popups = 0 // sign-in windows open over the panel
  let closing = null // the timer that lets a hidden feed go

  const showZoom = () => send('zoom', zoom.get(current))
  const zoom = createZoom({ dir, onChange: (name, factor) => {
    views[name]?.webContents.setZoomFactor(factor)
    if (name === current) showZoom()
  } })
  const showCrashed = () => send('crashed', (crashes[current] || 0) > CRASH_TRIES)
  const showSlow = () => send('slow', slow.has(current) ? current : null)
  const showLoading = () => send('loading', Boolean(views[current]?.webContents.isLoading()))
  const isLive = (name, page) => views[name]?.webContents === page

  // A site that isn't answering (a network that blocks it, say) would be a blank panel for good. Its
  // view comes out, so index.html can say so, and goes back the moment the site answers.
  const slowWatch = createSlowWatch(name => {
    if (!views[name]) return
    slow.add(name)
    if (name === current) { win.contentView.removeChildView(views[name]); showSlow() }
  }, schedule)
  const answered = name => {
    slowWatch.stop(name)
    if (!slow.delete(name) || name !== current) return
    win.contentView.addChildView(views[name], 0) // under the menu, if that is open
    layout()
    showSlow()
  }

  // Feeds load before you see them, and some start playing at once: off screen they stay silent and paused.
  const onScreen = name => name === current && win.isVisible()
  const setSound = () => { for (const [name, view] of Object.entries(views)) view.webContents.setAudioMuted(!onScreen(name)) }
  const load = (name, url = SITES[name]) => views[name].webContents.loadURL(url).catch(() => {}) // did-fail-load retries

  function makeView(name) {
    const view = new WebContentsView({ webPreferences: { session: feed.session, spellcheck: false } })
    view.setBackgroundColor(BG)
    const page = view.webContents
    page.setAudioMuted(!onScreen(name))
    page.on('media-started-playing', () => { if (isLive(name, page) && !onScreen(name)) pause(view) })
    page.on('did-navigate', (_, url) => { if (isLive(name, page) && url.startsWith('http')) answered(name) }) // never fires for an error page
    page.on('did-create-window', popup => { popups++; popup.once('closed', () => { popups-- }) })
    page.on('zoom-changed', (_, direction) => zoom.step(name, direction === 'in' ? 1 : -1))
    page.on('before-input-event', zoom.keys(() => name))
    // At Windows sign-in the app often starts before the network is up, leaving a blank feed.
    // Try again every few seconds; -3 is a navigation the page or you cancelled, not a failure.
    page.on('did-fail-load', (_, code, __, url, isMainFrame) => {
      if (isMainFrame && code !== -3) setTimeout(() => { if (isLive(name, page)) load(name, url) }, RETRY)
    })
    // A crashed or killed feed page would stay blank for good: load the site again. A page that
    // crashes on every load gets a few tries, then the bar's Reload button takes over.
    page.on('render-process-gone', () => {
      if (!isLive(name, page)) return // closed on purpose
      crashes[name] = (crashes[name] || 0) + 1
      if (crashes[name] > CRASH_TRIES) return showCrashed()
      setTimeout(() => { if (isLive(name, page)) load(name) }, RETRY)
    })
    page.on('did-finish-load', () => {
      page.setZoomFactor(zoom.get(name)) // Chromium can drop the zoom when a page reloads
      crashes[name] = 0
      feed.checkLogins()
      if (name === current) readySecond()
    })
    // Load at full speed even while the panel is hidden, so the feed is ready when it slides in;
    // once loaded, Chromium throttles it again. The bar under the tabs shows while it loads.
    const loading = on => { page.setBackgroundThrottling(!on); if (name === current) send('loading', on) }
    page.on('did-start-loading', () => loading(true))
    page.on('did-stop-loading', () => loading(false))
    feed.ready.then(() => {
      if (!isLive(name, page)) return
      asked.add(page)
      slowWatch.start(name)
      load(name)
    })
    return view
  }

  function close(name) {
    const view = views[name]
    delete views[name]
    slowWatch.stop(name)
    slow.delete(name)
    live = live.filter(n => n !== name)
    if (name === current) win.contentView.removeChildView(view)
    view.webContents.close()
  }

  const trim = () => live.slice(limits.live).forEach(close)

  // Puts the current feed in the panel, starting it if it isn't running, and closes the oldest.
  function showCurrent() {
    views[current] ||= makeView(current)
    if (!slow.has(current)) win.contentView.addChildView(views[current])
    layout()
    setSound()
    showSlow()
    showLoading()
    live = [current, ...live.filter(n => n !== current)]
    trim()
  }

  // Your second favourite, ready before you ask: loaded once the first is in, so it never slows that down.
  function readySecond() {
    const name = used.find(n => n !== current)
    if (!limits.second || !name || views[name] || live.length >= limits.live) return
    views[name] = makeView(name)
    views[name].setBounds(views[current].getBounds())
    live.push(name)
  }

  // The feed ready to be seen: before the panel comes out, and as soon as Claude starts a task. It may
  // have been closed (light mode). Or its load was cancelled (-3, which did-fail-load skips), which
  // leaves it blank for good, as nothing else retries it.
  function prepare() {
    if (!views[current]) showCurrent()
    const page = views[current].webContents
    if (isBlank({ asked: asked.has(page), loading: page.isLoading(), url: page.getURL() })) load(current)
    hidden()
  }

  // The panel is out of sight: in light mode its feed goes too, after a while. A sign-in pop-up
  // belongs to the feed behind it, so that one waits.
  function hidden() {
    clearTimeout(closing)
    if (!limits.closeAfter) return
    closing = setTimeout(() => {
      if (win.isDestroyed() || win.isVisible()) return
      if (popups) return hidden()
      Object.keys(views).forEach(close)
    }, limits.closeAfter)
  }

  // Everything the panel's page shows about the current feed, for when that page has just loaded.
  function announce() {
    send('tab-shown', current)
    showZoom()
    showCrashed()
    showSlow()
    showLoading()
  }

  return {
    has: name => NAMES.includes(name),
    current: () => current,
    isSlow: name => slow.has(name),
    show(name) {
      if (!SITES[name] || name === current) return
      if (views[current]) {
        pause(views[current]) // left behind: stop its video
        win.contentView.removeChildView(views[current])
      }
      current = name
      used = remember(used, name)
      onRecent(used)
      showCurrent()
      prepare()
      announce()
    },
    reload() {
      crashes[current] = 0
      showCrashed()
      if (views[current]) load(current)
      else showCurrent()
    },
    setLimits(next) { limits = next; trim(); hidden() },
    // Hovering a tab: open its connections now (DNS, TCP, TLS), so the click skips that wait.
    warm(name) { if (SITES[name] && !views[name]) feed.session.preconnect({ url: SITES[name], numSockets: 2 }) },
    layout: area => views[current]?.setBounds(area),
    pauseAll: () => Object.values(views).forEach(pause),
    resetZoom: () => zoom.set(current, 1),
    zoomKeys: () => zoom.keys(() => current),
    prepare, hidden, setSound, announce,
  }
}

module.exports = { createFeedViews, BG }

// The browser session the feeds share: what they may do, where they may go, and your logins.
const { app, session } = require('electron')
const fs = require('fs')
const path = require('path')
const { toSetDetails } = require('../core/cookies')
const { inFeed, leavesFeed } = require('../core/links')
const { openOutside } = require('./pages')

// X and Instagram treat Electron's own user agent as unusual, so present as plain Chrome. The
// version is the engine's real one: a made-up version that disagrees with what the page's own
// checks see is a bot signal, and a fixed one goes stale with every Electron update.
const CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`

// Ad and analytics hosts: no feed needs them to work, and they cost the most CPU and network.
const BLOCKED = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'google-analytics.com',
  'googletagmanager.com', 'scorecardresearch.com', 'ads-twitter.com', 'amazon-adsystem.com', 'adnxs.com',
  'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'quantserve.com', 'moatads.com']

// Cookies that only exist while signed in, and the feed each belongs to. Names only, never values.
const LOGIN_COOKIES = [['auth_token', 'x.com', 'x'], ['sessionid', 'instagram.com', 'instagram'],
  ['reddit_session', 'reddit.com', 'reddit'], ['LOGIN_INFO', 'youtube.com', 'youtube']]

// parent() is the window sign-in pop-ups open over; onLogins() runs when you sign in or out somewhere.
function createFeedSession({ dir, parent, onLogins }) {
  // Log in once: the login cookie survives restarts, encrypted (enableCookieEncryption fuse).
  // Electron has no password manager, so a password typed into X or Instagram is never stored.
  const feed = session.fromPartition('persist:feed')
  // Your Windows languages, said outright: the installer ships Chromium's own menus in English only.
  feed.setUserAgent(CHROME_UA, app.getPreferredSystemLanguages().join(','))
  // The feed gets no camera, mic, location, notifications or clipboard: it can only show pages.
  // Nor do the app's own pages, which ask for nothing.
  for (const ses of [feed, session.defaultSession]) {
    ses.setPermissionRequestHandler((_, __, allow) => allow(false))
    ses.setPermissionCheckHandler(() => false)
  }
  // Filtered natively by Chromium: the callback only ever runs for a blocked host.
  feed.webRequest.onBeforeRequest({ urls: BLOCKED.map(d => `*://*.${d}/*`) }, (_, done) => done({ cancel: true }))

  // Every page in the feed session, the sign-in pop-ups included, stays on FEED_HOSTS.
  app.on('web-contents-created', (_, contents) => {
    if (contents.session !== feed) return
    const guard = event => {
      if (!leavesFeed(event)) return
      event.preventDefault()
      openOutside(event.url)
    }
    contents.on('will-navigate', guard)
    contents.on('will-redirect', guard)
    // Sign-in pop-ups open over the panel; every other new-window link goes to your normal browser.
    contents.setWindowOpenHandler(({ url }) => {
      if (inFeed(url)) return { action: 'allow', overrideBrowserWindowOptions: { parent: parent(), autoHideMenuBar: true } }
      openOutside(url)
      return { action: 'deny' }
    })
  })

  // Logins saved before encryption was switched on are still plain text on disk: write them back.
  // Done before the feeds load, or a cookie a site refreshes meanwhile is overwritten with the old one.
  // Once only, and not marked from `npm start`, where the encryption fuse is off and it does nothing.
  const migrated = path.join(dir, 'cookies-encrypted')
  const ready = fs.existsSync(migrated) ? Promise.resolve() : feed.cookies.get({})
    .then(all => Promise.all(all.map(c => feed.cookies.set(toSetDetails(c)).catch(() => {}))))
    .then(() => feed.cookies.flushStore())
    .then(() => { if (app.isPackaged) fs.writeFileSync(migrated, '') }).catch(() => {})

  // Chromium writes cookies to disk on its own timer; a crash or a killed process before that
  // loses a login you just made. Write them now, each time the panel steps away and on quit.
  // Telegram keeps its login in site storage, not a cookie: write that too.
  const save = () => { feed.flushStorageData(); feed.cookies.flushStore().catch(() => {}) }

  // Electron's own domain filter mishandles the leading dot on these cookies, so match here.
  let logins = [] // the feeds you are signed in to
  const checkLogins = async () => {
    const all = await feed.cookies.get({}).catch(() => [])
    const now = LOGIN_COOKIES.filter(([name, domain]) => all.some(c => c.name === name && c.domain.endsWith(domain))).map(([, , site]) => site)
    if (now.join() === logins.join()) return
    logins = now
    onLogins()
  }
  feed.cookies.on('changed', (_, cookie, __, removed) => {
    if (!LOGIN_COOKIES.some(([name]) => name === cookie.name)) return
    if (!removed) save() // the moment you sign in, so nothing can lose it
    checkLogins()
  })

  return { session: feed, ready, save, checkLogins, logins: () => logins }
}

module.exports = { createFeedSession }

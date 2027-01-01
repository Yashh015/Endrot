// Locks on the app's two doors: its own pages, and the port Claude's hooks call. Free of Electron.

// Our pages hold the bridge to the app (settings, Claude's hooks). Locked, a page can load nothing from
// anywhere and runs only the script it shipped with, so a planted one could neither run nor phone home.
function lock(html, nonce) {
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">`
  const locked = html.replace('<meta charset="utf-8">', tag => tag + policy)
  if (locked === html) throw new Error('No place for the lock in this page')
  return locked.replaceAll('<script>', `<script nonce="${nonce}">`)
}

// Asked for by this PC's own address. A website can point its own name here, but not hide that name.
const isLocal = ({ headers }, port) => headers.host === `127.0.0.1:${port}`

// Claude's hooks use curl, which sends neither of these; every web page in a browser does.
const isHook = (req, port) => req.method === 'POST' && isLocal(req, port) && !req.headers.origin && !req.headers['sec-fetch-site']

module.exports = { lock, isLocal, isHook }

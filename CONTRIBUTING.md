# Contributing

Thanks for helping. Bug reports, fixes and small improvements are all welcome.

## Set up

You need Windows 10 or 11 and Node.js 22.12 or newer.

```
npm ci
npm start
```

The first start downloads Electron. If you already use Endrot, quit it from the tray first: both
copies listen for Claude on the same port. `npm start` keeps its own settings and logins, in
`%APPDATA%\scroll-companion-dev`, and never starts with Windows. Logins you make there are **not**
encrypted; only the built app does that.

There is no build step. The JavaScript in `src/` is what runs.

## Test

```
npm test
npm run smoke
```

- `npm test` checks the rules. It takes a few seconds.
- `npm run smoke` starts the real app in throwaway folders. App windows flash up while it runs. It never
  touches your own settings, logins or Claude setup. `npm run smoke -- light` runs only the checks with
  that word in their name.

Both also run on GitHub for every pull request.

## Where things go

- `src/core/` holds the rules: when the panel shows, what counts as slow, what may be loaded. No Electron
  here, so every rule can be tested without opening a window.
- `src/app/` holds the Windows and Electron parts, one job per file.
- `src/pages/` holds the app's own pages. They can load nothing from the internet and run only the script
  inside them.
- `src/main.js` starts the parts and connects them.

## Before a pull request

- Add a test that fails without your change.
- Keep it to one topic.
- Ask in an issue before adding a dependency. The app has one, and we would like to keep it that way.
- Keep the promises in the README: no tracking, nothing sent to us, and the panel only beside Claude.

# Endrot

Browse your social feeds while your coding agent works.

Endrot is a free, open-source Windows app. When your coding agent starts a long task, a panel slides in with
X, Instagram, YouTube, Reddit or Telegram. When the agent finishes or needs you, a chime sounds and the panel
slides away.

- **Stays out of your way.** The panel appears only beside your coding agent, never over other apps.
- **Private.** No account, no tracking, and no data sent to us.
- **Light.** It uses very little processing power when idle, and has a light mode for older PCs.

Endrot works on Windows 10 and 11, and supports one coding agent for now. See which one on the
[website](https://yashh015.github.io/Endrot/).

## Install

1. Download the installer from the [latest release](https://github.com/Yashh015/Endrot/releases/latest) and
   run it. It does not need administrator rights.
2. Choose a feed and log in. Use a username and password, because "Sign in with Google" does not work inside
   apps.
3. Press **Connect**, so Endrot knows when your coding agent is working.

To avoid hearing two chimes, turn off your coding agent's own notification sound.

**Windows may show a warning**, because the installer does not have a paid certificate. To continue, choose
**More info**, then **Run anyway**. You can [check your download](#check-your-download) first.

## Shortcuts

| Keys | Action |
|---|---|
| Ctrl+Q | Open or close the panel while your coding agent is in front |
| Ctrl+Alt+F | Pause or resume Endrot |
| Ctrl+Plus, Ctrl+Minus or Ctrl+mouse wheel | Zoom the feed |
| Ctrl+0 | Reset the zoom |

You can also click the small bar on the right edge of the screen to open the feed. Drag the left edge of the
panel to change its width.

## Performance

- **It does not slow your coding agent.** The agent never waits for Endrot.
- **It is quiet when idle.** In our test, it used about 1% of one processor core with a feed loaded but hidden.
- **Light mode saves memory.** It keeps one feed open instead of three to five, and closes it after five minutes out of
  sight. It turns on automatically on PCs with less than 8 GB of memory.
- **It recovers from errors.** If the app fails, it saves the error on your PC and restarts once.

## Privacy and security

- Endrot has no server. Your feeds connect directly to their own websites, as they do in a browser.
- Your coding agent sends Endrot only one of three signals: started, finished or needs attention. Your prompts
  and code are never included.
- Endrot checks which window is in front. It never records your keystrokes or your screen.
- Your passwords are never stored. Logins for X, Instagram, YouTube and Reddit are encrypted on your PC.
  Telegram keeps its login in its own site storage, which Endrot does not encrypt.
- Feeds cannot use your camera, microphone, location, notifications or clipboard.

### Check your download

GitHub builds the installer from the code in this repository and signs a record of it. To check your copy, use
the [GitHub CLI](https://cli.github.com):

```
gh attestation verify Endrot-Setup-0.2.1.exe --repo Yashh015/Endrot
```

### Changes to your PC

- **Connect** adds [three hooks](plugin/hooks/hooks.json) to your coding agent's `settings.json`, and saves a
  copy of the original as `settings.json.bak`. **Disconnect** removes the hooks.
- Endrot starts with Windows. You can turn this off in the settings.
- Your settings, logins and error log are stored in `%APPDATA%\scroll-companion`.

To remove Endrot, uninstall it from Windows Settings. This also removes the hooks and your data, but keeps the
`settings.json.bak` copy. If you added the Endrot plugin to your coding agent yourself, remove it there too.

## Development

You need Windows and Node.js 22.12 or newer.

```
npm ci
npm start
```

Run `npm test` for the unit tests, and `npm run smoke` to test the real app.

| Folder | Contents |
|---|---|
| `src/core` | The app's rules |
| `src/app` | Windows, feeds and system features |
| `src/pages` | The app's own pages |
| `plugin` | The plugin for your coding agent |
| `test` | Automated tests |
| `site` | The website |

To contribute, read [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, read
[SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Endrot is not affiliated with any coding agent, or with X, Instagram, YouTube, Reddit or
Telegram.

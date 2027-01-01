# Endrot

A side panel for X, Instagram, YouTube, Reddit and Telegram that slides in while Claude works on a long
task, and steps aside with a chime the moment Claude finishes or needs you. It only ever appears beside
Claude: switch to another app, minimise Claude or close it, and the panel goes too.

Free and open source. No account, no tracking. Windows 10 and 11.

## Install

1. Download the installer from the [latest release](https://github.com/Yashh015/Endrot/releases/latest)
   and run it. It installs for your Windows account only and never asks for admin rights.
2. Follow the window that opens: pick a feed and log in, try a practice run and the pause key, then press
   **Connect** so the app knows when Claude is working.
3. Turn off the Claude app's own notification sound, or you'll hear two chimes.

Log in to your feeds with a username and password: "Sign in with Google" refuses to work inside apps.

**Windows will warn you.** The installer isn't signed with a paid certificate, so Windows may say
"Windows protected your PC". Choose **More info**, then **Run anyway**. To check your download first, see
[Can I trust it?](#can-i-trust-it)

## Keys

| Key | Does |
|---|---|
| Ctrl+Q | Open or close the panel, in Claude |
| Ctrl+Alt+F | Pause for focused work, and resume. The tray icon is grey while paused |
| Ctrl + wheel, Ctrl+= / Ctrl+- | Zoom the feed; each feed remembers its own |
| Ctrl+0 | Back to 100% |

The bar on the right edge is yellow when on, and short and grey when paused. Click it to open the feed.
Drag the panel's left edge to change its width.

## Easy on your PC, and on Claude

- **Claude never waits for it.** The app's three hooks run in the background.
- **Quiet when idle.** With a feed loaded but hidden, it used about 1% of one processor core on our test PC
  (4 cores, 12 GB).
- **Light mode** keeps one feed instead of three, and closes it after 5 minutes out of sight. It turns on by
  itself on PCs with less than 8 GB of memory, and you can switch it in settings. In our test the app used
  about 160 MB with the feed closed, against 270 MB with two logged-out feeds loaded. Feeds you are logged
  in to use more.
- **It recovers.** A feed that crashes loads again. If the app itself fails, it writes the error to a file
  on your PC and restarts once.

## Can I trust it?

You don't have to take our word for it.

- **What's in the repo is what runs.** Plain JavaScript, no build step, and one runtime dependency:
  [koffi](https://koffi.dev), which lets it ask Windows which window is in front.
- **GitHub builds the installer** from this code, not somebody's PC, and signs a record of it. With the
  [GitHub CLI](https://cli.github.com) you can check yours:

  ```
  gh attestation verify Endrot-Setup-0.2.0.exe --repo Yashh015/Endrot
  ```

### What it can and can't see

- **Nothing is sent to us.** There is no server. The feeds talk to their own sites, as in your browser.
- Claude tells the app one word on your own PC (`127.0.0.1`): `prompt`, `stop` or `attention`. Nothing about
  your prompts or code is in it.
- Windows tells the app which window is in front. It never reads keystrokes or the screen.
- Your passwords are never stored. Logins for X, Instagram, YouTube and Reddit are kept encrypted, tied to
  your Windows account. Telegram keeps its login in its own site storage, which the app does not encrypt.
- The feeds get no camera, microphone, location, notifications or clipboard.
- The panel only opens its five feeds and their sign-in pages. Any other link opens in your normal browser.

### What it changes on your PC

- **Connect** adds three hooks to Claude Code's `settings.json`, listed in
  [plugin/hooks/hooks.json](plugin/hooks/hooks.json). A copy of your original is kept beside it as
  `settings.json.bak`. **Disconnect** takes them out. A newer version of the app updates its own hooks.
- It starts with Windows. You can switch that off in settings.
- Its settings, logins and error log are in `%APPDATA%\scroll-companion`.

Uninstalling from Windows Settings removes all of it, including those hooks. Two things stay: the
`settings.json.bak` copy, and the Claude Code plugin if you added it yourself. To remove the plugin, run
`claude plugin uninstall endrot@endrot`.

## Develop

Needs Windows and Node.js 22.12 or newer.

```
npm ci
npm start
npm test
npm run smoke
```

| Folder | Holds |
|---|---|
| `src/core` | The rules, free of Electron and fully tested |
| `src/app` | The windows, feeds and Windows parts, one job per file |
| `src/pages` | The app's own pages |
| `plugin` | The Claude Code plugin: the three hooks |
| `test` | Unit tests, and a smoke test that starts the real app |
| `site` | The landing page |

See [CONTRIBUTING.md](CONTRIBUTING.md) to help, [SECURITY.md](SECURITY.md) to report a security problem, and
[docs/RELEASE.md](docs/RELEASE.md) for how releases are made.

## Licence

[MIT](LICENSE). Not affiliated with Anthropic, X, Instagram, YouTube, Reddit or Telegram.

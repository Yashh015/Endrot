# Releasing Endrot

## Each release

1. Set the new version in `package.json` and in `plugin/.claude-plugin/plugin.json`, run `npm install` so
   the lock file follows, and commit.
2. Check it on a real PC: `npm run dist`, install `dist\Endrot-Setup-x.y.z.exe`, and give Claude a
   long task.
3. Tag it:

   ```
   git tag vx.y.z
   git push origin main vx.y.z
   ```

4. GitHub tests the code, builds the installer, signs a record of where it came from and drafts a release.
   Open the draft, say what changed, and publish it.

The build stops if the tag and `package.json` disagree, or if a test fails.

## Setting up a new repository

1. The repository's address appears in `README.md`, `src/main.js`, `site/index.html`, `site/privacy.html`,
   `site/public/install.ps1`, `site/src/config.ts` and two tests in `site/test`. Search for the old address
   and replace all of them.
2. **Settings > Pages > Source: GitHub Actions**, for the landing page.
3. **Settings > Advanced Security > Private vulnerability reporting: Enable**, which `SECURITY.md` points to.

## Names that must not change

The app was called True Brainrot before 0.2.0, and Scroll Companion before that. Two old names stay on
purpose: the `appId` in `package.json`, so a new version replaces an old one instead of installing beside
it, and the data folder `scroll-companion`, so nobody is logged out of their feeds.

## The Windows warning

Windows says "Windows protected your PC" because the installer isn't code-signed. Removing that needs a
paid certificate, such as Azure Trusted Signing; electron-builder uses it once `win.azureSignOptions` is set
in `package.json`.

## Not done yet

- Auto-update: people download each new version by hand.
- Mac and Linux: following Claude's window is Windows-only.

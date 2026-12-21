# Pomodoro Focus for Obsidian

A Pomodoro timer for [Obsidian](https://obsidian.md). It lives in the status bar, adds each completed focus session to your daily note, and can optionally pull GitHub issues in as focus tasks.

## Features

- **Status bar timer.** Shows `🍅 24:59`, `☕ 04:59` or `🌴 14:59`. Click the timer or the ribbon icon to start or pause it.
- **Focus, short-break and long-break cycle.** All three lengths are configurable, and so is how many focus sessions come before a long break.
- **Focus tasks.** Pick the current note or a GitHub issue as the task you're working on.
- **Daily-note log.** Each completed focus session adds a line such as `- 🍅 14:30 25m — [[My note]]`.
- **Saved state.** A running timer keeps going even if Obsidian restarts.
- **Optional settings.** The next session can start automatically, and a chime can play when a session ends.

### Commands

| Command                 | What it does                                                                   |
| ----------------------- | ------------------------------------------------------------------------------ |
| Start / pause timer     | Starts or pauses the current session                                           |
| Reset current session   | Restarts the current session from its full length                              |
| Skip to next session    | Goes from focus to a break, or from a break to focus                           |
| Focus on current note   | Uses the active note as your focus task                                        |
| Clear focus task        | Removes the current focus task                                                 |
| Focus on a GitHub issue | Lets you pick an open issue from your configured repo (only when GitHub is on) |

### GitHub integration (opt-in)

GitHub integration is off by default. The plugin makes no network requests unless you turn it on in settings.

- Set a repository as `owner/repo`.
- A token is optional for public repos. Use a [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to that repo with **Issues: read and write**.
- Optionally, the plugin can post a comment on the focused issue after each completed session.

> The token is stored in plain text in `.obsidian/plugins/pomodoro-focus/data.json`. Don't sync that file to places you don't trust.

## Install

### Manual

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/wintermuted/obsidian-pomodoro-focus/releases/latest).
2. Copy them into `<vault>/.obsidian/plugins/pomodoro-focus/`.
3. Turn on **Pomodoro Focus** under **Settings → Community plugins**.

### BRAT

You can also add `wintermuted/obsidian-pomodoro-focus` in the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin to get beta updates.

## Development

Use Node.js 26, the line in `.nvmrc`, to match CI.

```powershell
npm ci
```

```powershell
npm run dev
```

`npm run dev` rebuilds `main.js` whenever a file changes. To test it, link or copy this folder into a test vault's `.obsidian/plugins/pomodoro-focus/` folder, then reload Obsidian. The [Hot Reload](https://github.com/pjeby/hot-reload) plugin can do the reload for you.

```text
src/
  main.ts       Plugin, timer state machine, daily-note logging
  timer.ts      Break order and time display, with tests in timer.test.ts
  settings.ts   Settings model and settings tab
  github.ts     GitHub REST client and issue picker
  chime.ts      End-of-session sound
```

### Checks

| Script                 | What it runs                                                        |
| ---------------------- | ------------------------------------------------------------------- |
| `npm run lint`         | ESLint with Obsidian's `eslint-plugin-obsidianmd` recommended rules |
| `npm run format:check` | Prettier; `npm run format` fixes formatting                         |
| `npm run typecheck`    | TypeScript, without emitting                                        |
| `npm test`             | Node's built-in test runner on `src/**/*.test.ts`                   |
| `npm run build`        | Type check, then bundle `main.js` for release                       |

The **CI** workflow runs all five on every pull request and on pushes to `main`, following the wintermuted [green builds standard](https://github.com/wintermuted/corpo/blob/main/docs/adr/0003-keep-pull-requests-and-default-branches-green.md). Its last job, `CI`, needs every other job and fails unless each one succeeded or was skipped, so it's the one check `main` requires. When you add a job to `ci.yml`, add it to `CI`'s `needs`, and don't add a workflow-level `paths` filter.

Tests import Obsidian-free modules such as `timer.ts` with a `.ts` extension, because Node runs them directly; the `obsidian` package has no runtime code to load.

### Node version

The plugin follows the wintermuted [Node version policy](https://github.com/wintermuted/corpo/blob/main/docs/adr/0002-node-version-policy.md). `.nvmrc` holds the Active LTS line, `26`, and is the only pin: the workflows read it with `node-version-file: .nvmrc`, and `engines.node` starts at it (`>=26`). Each year, move to the new LTS line between late October and January 31 by changing `.nvmrc` and `engines.node` together.

`@types/node` is the exception. Node 26 only runs the tooling: install, lint, tests and the build. The plugin itself runs inside Obsidian, so its types follow the Node line in Obsidian desktop's Electron. That's `^24` today: Obsidian 1.15 ships Electron 43, which runs Node 24.22. On mobile there's no Node at all. Types for Node 26 would let the plugin compile calls to APIs that Obsidian doesn't have, such as `node:ffi` or `crypto.randomUUIDv7()`. Move `@types/node` when an Obsidian desktop release moves Electron to a newer Node line, not with `.nvmrc`.

`.npmrc` sets `strict-allow-scripts=true`, so `npm ci` fails if a dependency has an install script that isn't recorded in `allowScripts` in `package.json`. Only `esbuild` is approved. If a new dependency needs its script, run `npm install-scripts ls` to see it, then `npm install-scripts approve --no-allow-scripts-pin <name>`. If it doesn't need the script, run `npm install-scripts deny <name>` instead. After any dependency change, run `npm run lockfile:normalize` so the lockfile resolves from the public npm registry. CI runs `npm run lockfile:check`.

### GitHub Copilot app

Review and accept [the repository configuration](.github/github-app.yml) when prompted. New Copilot sessions run **Install dependencies** automatically. Run **Watch plugin** from the app's repository scripts to rebuild `main.js` as you edit; preview the plugin in your Obsidian test vault, not in a browser.

## Release

1. Bump the version. `npm version` updates `manifest.json` and `versions.json` too.

   ```powershell
   npm version patch
   ```

2. Push the commit and the new tag.

   ```powershell
   git push --follow-tags
   ```

3. The **Release** workflow builds the plugin. It then publishes a GitHub release with `main.js`, `manifest.json` and `styles.css`.

The tag must exactly match the version in `manifest.json`, with no `v` prefix. The repo's `.npmrc` sets `tag-version-prefix=""` so `npm version` creates tags in that format.

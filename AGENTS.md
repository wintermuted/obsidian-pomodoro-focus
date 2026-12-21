# Agent instructions

- Use Node 26, the line in `.nvmrc`, for the tooling. Pin Node only in `.nvmrc`, and keep `engines.node` on the same line.
- Keep `@types/node` on the Node line of Obsidian desktop's Electron, not the `.nvmrc` line, because the plugin runs inside Obsidian. That's `^24` today: Obsidian 1.15 ships Electron 43, which runs Node 24.22. Don't move it to `^26`, even though corpo's `node-policy-check.mjs` warns about it. Move it only when Obsidian desktop moves Electron to a newer Node line.
- `.npmrc` sets `strict-allow-scripts=true`. If `npm ci` fails with `ESTRICTALLOWSCRIPTS`, check the new dependency's install script with `npm install-scripts ls`. Approve build tools by name with `npm install-scripts approve --no-allow-scripts-pin <name>`, and deny scripts the build doesn't need with `npm install-scripts deny <name>`. Never bypass the check with `--dangerously-allow-all-scripts`.
- After any dependency change, run `npm run lockfile:normalize` before committing. npm writes a private registry mirror's URLs into the lockfile when it's configured to use one, and CI's `lockfile:check` rejects lockfiles that resolve from anywhere but the public npm registry.
- Keep the `CI` job in `.github/workflows/ci.yml` running on every pull request: no workflow-level `paths` filter, and every other job listed in its `needs`.

import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  // main.js is the bundle; the .mjs files and scripts/ are Node scripts, not plugin source.
  globalIgnores(["node_modules", "main.js", "esbuild.config.mjs", "version-bump.mjs", "scripts/"]),
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.*"],
        },
      },
    },
  },
  {
    files: ["**/*.test.ts"],
    rules: {
      // node:test runs each test() it registers; the returned promise doesn't need awaiting.
      "@typescript-eslint/no-floating-promises": [
        "error",
        { allowForKnownSafeCalls: [{ from: "package", name: ["describe", "it", "test"], package: "node:test" }] },
      ],
    },
  },
]);

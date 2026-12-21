import { App, PluginSettingTab, Setting } from "obsidian";
import type PomodoroFocusPlugin from "./main";

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakEvery: number;
  autoStartNext: boolean;
  playSound: boolean;
  logToNote: boolean;
  logFolder: string;
  logDateFormat: string;
  githubEnabled: boolean;
  githubRepo: string;
  githubToken: string;
  githubCommentOnFocus: boolean;
}

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  autoStartNext: false,
  playSound: true,
  logToNote: true,
  logFolder: "",
  logDateFormat: "YYYY-MM-DD",
  githubEnabled: false,
  githubRepo: "",
  githubToken: "",
  githubCommentOnFocus: false,
};

type NumericKey = {
  [K in keyof PomodoroSettings]: PomodoroSettings[K] extends number ? K : never;
}[keyof PomodoroSettings];

export class PomodoroSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: PomodoroFocusPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const s = this.plugin.settings;
    const save = async () => {
      await this.plugin.persist();
      this.plugin.render();
    };

    const minutes = (name: string, key: NumericKey, max: number) =>
      new Setting(containerEl).setName(name).addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "1";
        text.inputEl.max = String(max);
        text.setValue(String(s[key])).onChange(async (value) => {
          const n = parseInt(value, 10);
          if (n >= 1 && n <= max) {
            s[key] = n;
            await save();
          }
        });
      });

    containerEl.empty();

    new Setting(containerEl).setName("Timer").setHeading();
    minutes("Focus (minutes)", "focusMinutes", 180);
    minutes("Short break (minutes)", "shortBreakMinutes", 60);
    minutes("Long break (minutes)", "longBreakMinutes", 120);
    minutes("Long break after every N focus sessions", "longBreakEvery", 12);
    new Setting(containerEl).setName("Auto-start next session").addToggle((t) =>
      t.setValue(s.autoStartNext).onChange(async (v) => {
        s.autoStartNext = v;
        await save();
      }),
    );
    new Setting(containerEl).setName("Play a chime when a session ends").addToggle((t) =>
      t.setValue(s.playSound).onChange(async (v) => {
        s.playSound = v;
        await save();
      }),
    );

    new Setting(containerEl).setName("Logging").setHeading();
    new Setting(containerEl)
      .setName("Log focus sessions to a daily note")
      .setDesc('Appends a line like "- 🍅 14:30 25m — [[My note]]".')
      .addToggle((t) =>
        t.setValue(s.logToNote).onChange(async (v) => {
          s.logToNote = v;
          await save();
        }),
      );
    new Setting(containerEl)
      .setName("Daily note folder")
      .setDesc("Leave blank for the vault root.")
      .addText((t) =>
        t
          .setPlaceholder("Daily Notes")
          .setValue(s.logFolder)
          .onChange(async (v) => {
            s.logFolder = v.trim();
            await save();
          }),
      );
    new Setting(containerEl)
      .setName("Daily note date format")
      .setDesc("Moment.js format used for the file name.")
      .addText((t) =>
        t.setValue(s.logDateFormat).onChange(async (v) => {
          s.logDateFormat = v.trim() || DEFAULT_SETTINGS.logDateFormat;
          await save();
        }),
      );

    new Setting(containerEl).setName("GitHub (optional)").setHeading();
    new Setting(containerEl)
      .setName("Enable GitHub integration")
      .setDesc('Adds the "Focus on a GitHub issue" command. Nothing is sent to GitHub unless this is on.')
      .addToggle((t) =>
        t.setValue(s.githubEnabled).onChange(async (v) => {
          s.githubEnabled = v;
          await save();
          this.display();
        }),
      );

    if (!s.githubEnabled) return;

    new Setting(containerEl).setName("Repository").addText((t) =>
      t
        .setPlaceholder("owner/repo")
        .setValue(s.githubRepo)
        .onChange(async (v) => {
          s.githubRepo = v.trim();
          await save();
        }),
    );
    new Setting(containerEl)
      .setName("Token")
      .setDesc(
        "Optional for public repos. Use a fine-grained token with Issues access. Stored in plain text in this plugin's data.json.",
      )
      .addText((t) => {
        t.inputEl.type = "password";
        t.setValue(s.githubToken).onChange(async (v) => {
          s.githubToken = v.trim();
          await save();
        });
      });
    new Setting(containerEl).setName("Comment on the issue after each focus session").addToggle((t) =>
      t.setValue(s.githubCommentOnFocus).onChange(async (v) => {
        s.githubCommentOnFocus = v;
        await save();
      }),
    );
  }
}

import { Notice, Plugin, TFile, moment, normalizePath } from "obsidian";
import { playChime } from "./chime";
import { GitHubClient, IssueSuggestModal, REPO_PATTERN } from "./github";
import { DEFAULT_SETTINGS, PomodoroSettingTab, PomodoroSettings } from "./settings";

type Mode = "focus" | "short" | "long";

interface FocusTask {
  label: string;
  notePath?: string;
  issue?: { repo: string; number: number; url: string };
}

interface TimerState {
  mode: Mode;
  endsAt: number | null;
  remainingMs: number | null;
  completedFocus: number;
  task: FocusTask | null;
}

const DEFAULT_TIMER: TimerState = { mode: "focus", endsAt: null, remainingMs: null, completedFocus: 0, task: null };
const MODE_ICON: Record<Mode, string> = { focus: "🍅", short: "☕", long: "🌴" };
const MODE_LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };

export default class PomodoroFocusPlugin extends Plugin {
  settings: PomodoroSettings = { ...DEFAULT_SETTINGS };
  timer: TimerState = { ...DEFAULT_TIMER };
  private statusEl: HTMLElement | null = null;
  private completing = false;

  async onload(): Promise<void> {
    const data = ((await this.loadData()) ?? {}) as { settings?: Partial<PomodoroSettings>; timer?: Partial<TimerState> };
    this.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    this.timer = { ...DEFAULT_TIMER, ...data.timer };

    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("pomodoro-status");
    this.registerDomEvent(this.statusEl, "click", () => void this.toggle());

    this.addRibbonIcon("timer", "Start / pause Pomodoro", () => void this.toggle());

    this.addCommand({ id: "toggle", name: "Start / pause timer", callback: () => void this.toggle() });
    this.addCommand({ id: "reset", name: "Reset current session", callback: () => void this.reset() });
    this.addCommand({ id: "skip", name: "Skip to next session", callback: () => void this.skip() });
    this.addCommand({
      id: "focus-current-note",
      name: "Focus on current note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return false;
        if (!checking) void this.setTask({ label: file.basename, notePath: file.path });
        return true;
      },
    });
    this.addCommand({
      id: "clear-task",
      name: "Clear focus task",
      checkCallback: (checking) => {
        if (!this.timer.task) return false;
        if (!checking) void this.setTask(null);
        return true;
      },
    });
    this.addCommand({
      id: "pick-github-issue",
      name: "Focus on a GitHub issue",
      checkCallback: (checking) => {
        if (!this.settings.githubEnabled) return false;
        if (!checking) void this.pickGitHubIssue();
        return true;
      },
    });

    this.addSettingTab(new PomodoroSettingTab(this.app, this));
    this.registerInterval(window.setInterval(() => void this.tick(), 500));
    this.render();
  }

  // ---------- Timer ----------

  private durationMs(mode: Mode): number {
    const s = this.settings;
    const minutes = { focus: s.focusMinutes, short: s.shortBreakMinutes, long: s.longBreakMinutes }[mode];
    return minutes * 60_000;
  }

  private isRunning(): boolean {
    return this.timer.endsAt != null;
  }

  private remainingMs(): number {
    const t = this.timer;
    if (t.endsAt != null) return Math.max(0, t.endsAt - Date.now());
    return t.remainingMs ?? this.durationMs(t.mode);
  }

  private nextBreakMode(): Mode {
    return this.timer.completedFocus % this.settings.longBreakEvery === 0 ? "long" : "short";
  }

  async toggle(): Promise<void> {
    const t = this.timer;
    if (this.isRunning()) {
      t.remainingMs = this.remainingMs();
      t.endsAt = null;
    } else {
      t.endsAt = Date.now() + this.remainingMs();
      t.remainingMs = null;
    }
    await this.persist();
    this.render();
  }

  async reset(): Promise<void> {
    this.timer.endsAt = null;
    this.timer.remainingMs = null;
    await this.persist();
    this.render();
  }

  async skip(): Promise<void> {
    const t = this.timer;
    t.mode = t.mode === "focus" ? this.nextBreakMode() : "focus";
    t.endsAt = null;
    t.remainingMs = null;
    await this.persist();
    this.render();
  }

  async setTask(task: FocusTask | null): Promise<void> {
    this.timer.task = task;
    await this.persist();
    this.render();
    new Notice(task ? `Focusing on: ${task.label}` : "Focus task cleared");
  }

  private async tick(): Promise<void> {
    if (this.completing) return;
    if (this.isRunning() && this.remainingMs() <= 0) {
      this.completing = true;
      try {
        await this.completeSession();
      } finally {
        this.completing = false;
      }
    } else {
      this.render();
    }
  }

  private async completeSession(): Promise<void> {
    const t = this.timer;
    const finished = t.mode;
    const finishedAt = t.endsAt ?? Date.now();

    if (finished === "focus") {
      t.completedFocus += 1;
      t.mode = this.nextBreakMode();
    } else {
      t.mode = "focus";
    }
    t.endsAt = this.settings.autoStartNext ? Date.now() + this.durationMs(t.mode) : null;
    t.remainingMs = null;
    await this.persist();
    this.render();

    if (this.settings.playSound) playChime();
    new Notice(
      finished === "focus"
        ? `🍅 Focus session done — time for a ${MODE_LABEL[t.mode].toLowerCase()}.`
        : "☕ Break over — ready to focus?",
      8000,
    );

    if (finished !== "focus") return;

    if (this.settings.logToNote) {
      await this.logSession(finishedAt).catch((e: Error) => new Notice(`Pomodoro log failed: ${e.message}`));
    }
    const issue = t.task?.issue;
    if (issue && this.settings.githubEnabled && this.settings.githubCommentOnFocus) {
      await new GitHubClient(this.settings.githubToken)
        .comment(issue.repo, issue.number, `🍅 Completed a ${this.settings.focusMinutes}-minute focus session.`)
        .catch((e: Error) => new Notice(`GitHub comment failed: ${e.message}`));
    }
  }

  // ---------- Logging ----------

  private taskLink(task: FocusTask | null): string {
    if (!task) return "";
    if (task.issue) return ` — [${task.issue.repo}#${task.issue.number}](${task.issue.url}) ${task.label}`;
    if (task.notePath) {
      const file = this.app.vault.getAbstractFileByPath(task.notePath);
      if (file instanceof TFile) return ` — [[${this.app.metadataCache.fileToLinktext(file, "")}]]`;
    }
    return ` — ${task.label}`;
  }

  private async logSession(finishedAt: number): Promise<void> {
    const when = moment(finishedAt);
    const fileName = `${when.format(this.settings.logDateFormat)}.md`;
    const folder = this.settings.logFolder ? normalizePath(this.settings.logFolder) : "";
    const path = normalizePath(folder ? `${folder}/${fileName}` : fileName);
    const line = `- 🍅 ${when.format("HH:mm")} ${this.settings.focusMinutes}m${this.taskLink(this.timer.task)}`;

    const { vault } = this.app;
    const existing = vault.getAbstractFileByPath(path);
    if (!existing) {
      const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (parent && !vault.getAbstractFileByPath(parent)) await vault.createFolder(parent);
      await vault.create(path, `${line}\n`);
      return;
    }
    if (!(existing instanceof TFile)) throw new Error(`${path} is not a file`);
    await vault.process(existing, (data) => `${data}${data && !data.endsWith("\n") ? "\n" : ""}${line}\n`);
  }

  // ---------- GitHub (opt-in) ----------

  private async pickGitHubIssue(): Promise<void> {
    const repo = this.settings.githubRepo.trim();
    if (!REPO_PATTERN.test(repo)) {
      new Notice("Set a GitHub repository (owner/repo) in Pomodoro Focus settings.");
      return;
    }
    try {
      const issues = await new GitHubClient(this.settings.githubToken).listOpenIssues(repo);
      if (!issues.length) {
        new Notice(`No open issues in ${repo}.`);
        return;
      }
      new IssueSuggestModal(this.app, issues, (issue) =>
        void this.setTask({ label: issue.title, issue: { repo, number: issue.number, url: issue.html_url } }),
      ).open();
    } catch (e) {
      new Notice((e as Error).message);
    }
  }

  // ---------- UI ----------

  render(): void {
    if (!this.statusEl) return;
    const t = this.timer;
    const total = Math.ceil(this.remainingMs() / 1000);
    const time = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    const running = this.isRunning();

    this.statusEl.setText(`${MODE_ICON[t.mode]} ${time}${running ? "" : " ⏸"}`);
    this.statusEl.toggleClass("is-focus", t.mode === "focus");
    this.statusEl.toggleClass("is-break", t.mode !== "focus");
    this.statusEl.toggleClass("is-paused", !running);
    const task = t.task ? `\nTask: ${t.task.label}` : "";
    this.statusEl.setAttr(
      "aria-label",
      `${MODE_LABEL[t.mode]} — click to ${running ? "pause" : "start"}${task}\nFocus sessions completed: ${t.completedFocus}`,
    );
  }

  async persist(): Promise<void> {
    await this.saveData({ settings: this.settings, timer: this.timer });
  }
}

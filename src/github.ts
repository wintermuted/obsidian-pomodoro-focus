import { App, SuggestModal, requestUrl } from "obsidian";

export interface GitHubIssue {
  number: number;
  title: string;
  html_url: string;
  labels: Array<string | { name?: string }>;
  pull_request?: unknown;
}

export const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

export class GitHubClient {
  constructor(private token: string) {}

  private async request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (body) headers["Content-Type"] = "application/json";

    const res = await requestUrl({
      url: `https://api.github.com${path}`,
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      throw: false,
    });
    if (res.status >= 400) {
      const message = (res.json as { message?: string } | undefined)?.message ?? `HTTP ${res.status}`;
      throw new Error(`GitHub ${res.status}: ${message}`);
    }
    return res.json as T;
  }

  async listOpenIssues(repo: string): Promise<GitHubIssue[]> {
    const items = await this.request<GitHubIssue[]>(`/repos/${repo}/issues?state=open&per_page=100`);
    return items.filter((i) => !i.pull_request);
  }

  async comment(repo: string, issueNumber: number, body: string): Promise<void> {
    if (!this.token) throw new Error("a token is required to comment");
    await this.request(`/repos/${repo}/issues/${issueNumber}/comments`, "POST", { body });
  }
}

export class IssueSuggestModal extends SuggestModal<GitHubIssue> {
  constructor(
    app: App,
    private issues: GitHubIssue[],
    private onChoose: (issue: GitHubIssue) => void,
  ) {
    super(app);
    this.setPlaceholder("Pick an issue to focus on…");
  }

  getSuggestions(query: string): GitHubIssue[] {
    const q = query.toLowerCase();
    return this.issues.filter((i) => `#${i.number} ${i.title}`.toLowerCase().includes(q));
  }

  renderSuggestion(issue: GitHubIssue, el: HTMLElement): void {
    el.addClass("pomodoro-issue-suggestion");
    el.createDiv({ text: `#${issue.number} ${issue.title}` });
    const labels = issue.labels
      .map((l) => (typeof l === "string" ? l : (l.name ?? "")))
      .filter(Boolean)
      .join(", ");
    if (labels) el.createEl("small", { text: labels });
  }

  onChooseSuggestion(issue: GitHubIssue): void {
    this.onChoose(issue);
  }
}

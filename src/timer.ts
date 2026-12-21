export type Mode = "focus" | "short" | "long";

/** The break after a focus session: a long break after every `longBreakEvery` completed focus sessions. */
export function nextBreakMode(completedFocus: number, longBreakEvery: number): Mode {
  return completedFocus % longBreakEvery === 0 ? "long" : "short";
}

/** Formats a remaining time as MM:SS, rounding up to the next whole second. */
export function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

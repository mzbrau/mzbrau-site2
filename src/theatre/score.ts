import { clamp } from "./timing";

/**
 * The running order. Time on this clock is "show seconds": acts are scrubbed by
 * the audience's scroll, changes between them run at the crew's own pace.
 */
export const ACTS = [
  { id: "opening", length: 4 },
  { id: "fig", length: 6 },
  { id: "timetrove", length: 6 },
  { id: "gitdelta", length: 6 },
  { id: "actions-insights", length: 6 },
  { id: "listpilot", length: 7 },
  { id: "notey", length: 7 },
  { id: "finale", length: 7 },
] as const;

/** Length of the change that follows each act. */
export const CHANGES = [12.5, 9, 9.8, 9.8, 9.6, 10.6, 10] as const;

export interface ActSpan {
  start: number;
  end: number;
}

export const spans: ActSpan[] = [];
{
  let t = 0;
  ACTS.forEach((act, i) => {
    spans.push({ start: t, end: t + act.length });
    t += act.length + (CHANGES[i] ?? 0);
  });
}

export interface Moment {
  /** Act on stage, or the one being struck during a change. */
  act: number;
  /** Progress through the act. */
  u: number;
  /** Seconds into the change, or null while an act is playing. */
  s: number | null;
}

export function momentAt(t: number): Moment {
  for (let i = 0; i < spans.length; i += 1) {
    const { start, end } = spans[i];
    if (t <= end) return { act: i, u: clamp((t - start) / (end - start)), s: null };
    if (i < CHANGES.length && t < end + CHANGES[i]) return { act: i, u: 1, s: t - end };
  }
  return { act: spans.length - 1, u: 1, s: null };
}

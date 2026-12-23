export type Ease = (t: number) => number;

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const linear: Ease = (t) => t;
export const smooth: Ease = (t) => t * t * (3 - 2 * t);
/** Heavy scenery: slow to get moving, slow to stop. */
export const heavy: Ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const easeOut: Ease = (t) => 1 - (1 - t) ** 3;
export const easeIn: Ease = (t) => t * t;

/** 0 before `a`, 1 after `b`, eased between. */
export function ramp(t: number, a: number, b: number, ease: Ease = smooth): number {
  return ease(clamp((t - a) / (b - a)));
}

/** Rises over [a, b] and falls over [c, d]. */
export function pulse(t: number, a: number, b: number, c: number, d: number): number {
  return ramp(t, a, b) * (1 - ramp(t, c, d));
}

export type Key = readonly [time: number, value: number];

/** Evaluates keyframes. Everything on stage is a pure function of time, so it can run backwards. */
export function track(t: number, keys: readonly Key[], ease: Ease = smooth): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, ease(clamp((t - t0) / (t1 - t0))));
    }
  }
  return keys[keys.length - 1][1];
}

/** The shudder left in a tall flat after its wagon stops at time `at`. */
export function shudder(t: number, at: number, amount = 0.012, freq = 13): number {
  const since = t - at;
  if (since < 0) return 0;
  return Math.exp(-since * 3.6) * Math.sin(since * freq) * amount;
}

/** Repeatable pseudo-random generator so the house is dressed the same way every night. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

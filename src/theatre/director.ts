import { ACTS, CHANGES, momentAt, spans } from "./score";
import { clamp, lerp } from "./timing";

interface Page {
  top: number;
  act: number;
  change: number;
}

/**
 * Turns scrolling into called cues.
 *
 * Inside an act the audience scrubs it directly. Scrolling past the end of an
 * act calls the next change, which then plays out in full at its own pace,
 * wherever the scrollbar happens to stop. Long jumps cut through a blackout.
 */
export class Director {
  /** Position on the show clock. */
  t = 0;
  /** 0..1 blackout laid over the picture for cuts. */
  veil = 0;
  private pages: Page[] = [];
  private called = 0;
  private anchorY = 0;
  private lastY = 0;
  private leapt = false;
  private direction: 1 | -1 = 1;
  private rate = 1;
  private cut: { to: number; done: boolean } | null = null;
  private sections: HTMLElement[];
  private still: boolean;

  constructor(sections: HTMLElement[], still: boolean) {
    this.sections = sections;
    this.still = still;
    this.measure();
  }

  measure(): void {
    this.pages = this.sections.map((section, i) => {
      const height = section.offsetHeight;
      const share = CHANGES[i] === undefined ? 0 : Number(section.dataset.changeShare ?? 0.4);
      // The last act must finish before the programme starts to cover the stage.
      const usable = i === this.sections.length - 1 ? height - window.innerHeight : height;
      return {
        top: section.offsetTop,
        act: Math.max(1, usable * (1 - share)),
        change: usable * share,
      };
    });
  }

  /** Where the scrollbar is asking the show to be. */
  private request(): { act: number; t: number } {
    const y = window.scrollY;
    if (Math.abs(y - this.anchorY) > 24) {
      this.direction = y > this.anchorY ? 1 : -1;
      this.anchorY = y;
    }
    let i = this.pages.length - 1;
    while (i > 0 && y < this.pages[i].top - 1) i -= 1;
    const page = this.pages[i];
    const into = y - page.top;
    if (into <= page.act) {
      this.called = i;
      return { act: i, t: lerp(spans[i].start, spans[i].end, clamp(into / page.act)) };
    }
    if (!page.change) return { act: i, t: spans[i].end };

    const through = (into - page.act) / page.change;
    if (this.called < i) this.called = i;
    if (this.called > i + 1) this.called = i + 1;
    if (this.direction === 1 && through > 0.08) this.called = i + 1;
    if (this.direction === -1 && through < 0.92) this.called = i;
    return this.called === i
      ? { act: i, t: spans[i].end }
      : { act: i + 1, t: spans[i + 1].start };
  }

  /** Jumps straight to the current scroll position, for first load. */
  settle(): void {
    const goal = this.request();
    this.lastY = window.scrollY;
    this.t = this.still ? this.pose(goal.act) : goal.t;
  }

  private pose(act: number): number {
    return lerp(spans[act].start, spans[act].end, act === 0 ? 0.3 : act === ACTS.length - 1 ? 0.5 : 0.9);
  }

  update(dt: number): void {
    const goal = this.request();
    // A link or a dragged scrollbar moves screens at once; a wheel or a thumb never does.
    if (Math.abs(window.scrollY - this.lastY) > window.innerHeight * 1.2) this.leapt = true;
    this.lastY = window.scrollY;

    if (this.still) {
      const pose = this.pose(goal.act);
      if (Math.abs(pose - this.t) > 0.01 && !this.cut) this.cut = { to: pose, done: false };
    } else if (!this.cut) {
      const now = momentAt(this.t);
      const place = now.act + (now.s === null ? 0 : 0.5);
      const behind = Math.abs(goal.act - place);
      if (behind < 1) this.leapt = false;
      if (behind > (this.leapt ? 1.1 : 3.1)) {
        this.leapt = false;
        // Pick the show up late in the change, as the new set lands.
        const lead = goal.act > 0 && goal.t - spans[goal.act].start < 1.5 ? 1.75 : 0;
        this.cut = { to: goal.t - lead, done: false };
      }
    }

    if (this.cut) {
      if (!this.cut.done) {
        this.veil = Math.min(1, this.veil + dt / 0.35);
        if (this.veil === 1) {
          this.t = this.cut.to;
          this.cut.done = true;
        }
        return;
      }
      this.veil = Math.max(0, this.veil - dt / 0.45);
      if (this.veil === 0) this.cut = null;
      if (this.still) return;
    }

    this.run(goal, dt);
  }

  private run(goal: { act: number; t: number }, dt: number): void {
    const distance = goal.t - this.t;
    if (Math.abs(distance) < 1e-4) {
      this.t = goal.t;
      return;
    }
    const now = momentAt(this.t);
    const sign = Math.sign(distance);

    if (now.s === null && now.act === goal.act) {
      const step = distance * (1 - Math.exp(-dt * 5));
      this.t += sign * Math.min(Math.abs(step), dt * 5);
      return;
    }

    // An eager audience hurries the crew a little, but never skips the work.
    let pace = 1;
    if (now.s === null) pace = 4.6;
    else {
      const landing = sign > 0 ? now.act + 1 : now.act;
      if (landing !== goal.act) pace = 2.6 + Math.abs(goal.act - landing) * 0.8;
      else if (Math.abs(goal.t - (sign > 0 ? spans[landing].start : spans[landing].end)) > 1.2) pace = 1.7;
      if (sign < 0) pace *= 1.35;
    }
    this.rate = lerp(this.rate, pace, 1 - Math.exp(-dt * 3));
    const next = this.t + sign * this.rate * dt;
    this.t = sign > 0 ? Math.min(next, goal.t) : Math.max(next, goal.t);
  }
}

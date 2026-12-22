import type { MotionContext, SceneTimeline } from "../app/animation-manager";

export abstract class BaseScene {
  abstract readonly id: string;
  protected root!: HTMLElement;
  protected timeline?: SceneTimeline;
  protected cleanups: Array<() => void> = [];

  abstract render(): string;

  initialise(root: HTMLElement, _ctx: MotionContext): void {
    this.root = root;
  }

  abstract createTimeline(ctx: MotionContext): void;

  destroy(): void {
    this.timeline?.scrollTrigger?.kill();
    this.timeline?.kill();
    this.timeline = undefined;
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups = [];
  }

  protected qs<T extends Element>(selector: string): T {
    const node = this.root.querySelector<T>(selector);
    if (!node) {
      throw new Error(`Missing ${selector} in scene ${this.id}`);
    }
    return node;
  }

  protected qsa<T extends Element>(selector: string): T[] {
    return [...this.root.querySelectorAll<T>(selector)];
  }
}

export function technicianMarkup(): string {
  return `
    <button class="technician" type="button" data-easter="technician" aria-label="A lighting technician waits in the wings">
      <svg viewBox="0 0 54 92" aria-hidden="true">
        <circle cx="27" cy="12" r="8"></circle>
        <path d="M16 26h22l4 28H12z"></path>
        <path d="M18 54h8v34h-8zm12 0h8v34h-8z"></path>
        <path d="M38 32h12v4H38z"></path>
      </svg>
    </button>
  `;
}

export function projectCopy(options: {
  kicker: string;
  title: string;
  tagline: string;
  projectId: string;
  websiteUrl: string;
}): string {
  return `
    <div class="scene-copy">
      <p class="kicker">${options.kicker}</p>
      <h2>${options.title}</h2>
      <p class="tagline">${options.tagline}</p>
      <div class="scene-actions">
        <button class="btn btn-primary" type="button" data-open-project="${options.projectId}">
          Programme note
        </button>
        <a class="btn" href="${options.websiteUrl}" rel="noreferrer">Visit project</a>
      </div>
    </div>
  `;
}

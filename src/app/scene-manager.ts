import { projects } from "../data/projects";
import { profile } from "../data/profile";
import { ActionsInsightsScene } from "../scenes/actions-insights/actions-insights-scene";
import type { BaseScene } from "../scenes/base-scene";
import { FigScene } from "../scenes/fig/fig-scene";
import { FinaleScene } from "../scenes/finale/finale-scene";
import { GitDeltaScene } from "../scenes/gitdelta/gitdelta-scene";
import { ListPilotScene } from "../scenes/listpilot/listpilot-scene";
import { NoteyScene } from "../scenes/notey/notey-scene";
import { OpeningScene } from "../scenes/opening/opening-scene";
import { TimeTroveScene } from "../scenes/timetrove/timetrove-scene";
import { warmWhenNear } from "./asset-manager";
import { readMotionContext, refreshScroll, ScrollTrigger, type MotionContext } from "./animation-manager";

export class SceneManager {
  private scenes: BaseScene[] = [
    new OpeningScene(),
    new FigScene(),
    new TimeTroveScene(),
    new GitDeltaScene(),
    new ActionsInsightsScene(),
    new ListPilotScene(),
    new NoteyScene(),
    new FinaleScene(),
  ];
  private ctx: MotionContext = readMotionContext();
  private observers: Array<() => void> = [];

  mount(root: HTMLElement): void {
    this.ctx = readMotionContext();
    document.documentElement.classList.toggle("reduced-motion", this.ctx.reducedMotion);

    root.innerHTML = `
      <div class="theatre">
        <div class="proscenium" aria-hidden="true"></div>
        <div class="grain" aria-hidden="true"></div>
        <main id="performance">
          ${this.scenes.map((scene) => scene.render()).join("")}
        </main>
        ${this.programmeMarkup()}
        ${this.backstageMarkup()}
      </div>
    `;

    for (const scene of this.scenes) {
      const element = root.querySelector<HTMLElement>(`#${scene.id}`);
      if (!element) continue;
      scene.initialise(element, this.ctx);
      scene.createTimeline(this.ctx);
      const project = projects.find((item) => item.id === scene.id);
      if (project) {
        this.observers.push(
          warmWhenNear(
            element,
            project.screenshots.map((shot) => shot.src),
          ),
        );
      }
    }

    this.bindActiveScene();
    refreshScroll();
  }

  get sceneIds(): string[] {
    return this.scenes.map((scene) => scene.id);
  }

  destroy(): void {
    for (const scene of this.scenes) scene.destroy();
    for (const stop of this.observers) stop();
    this.observers = [];
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  }

  private bindActiveScene(): void {
    for (const scene of this.scenes) {
      ScrollTrigger.create({
        trigger: `#${scene.id}`,
        start: "top center",
        end: "bottom center",
        onEnter: () => this.onActive?.(scene.id),
        onEnterBack: () => this.onActive?.(scene.id),
      });
    }
  }

  onActive?: (id: string) => void;

  private programmeMarkup(): string {
    return `
      <section class="programme" id="programme">
        <p class="kicker">Programme</p>
        <h2>The works, without the scenery</h2>
        <p>Jump straight to a project if you would rather skip the performance.</p>
        <ul class="programme-list">
          ${projects
            .map(
              (project) => `
            <li class="programme-item">
              <div>
                <strong>${project.name}</strong>
                <div><span>${project.tagline}</span></div>
              </div>
              <div class="scene-actions">
                <button class="btn btn-primary" type="button" data-open-project="${project.id}">Details</button>
                <a class="btn" href="${project.websiteUrl}" rel="noreferrer">Website</a>
              </div>
            </li>`,
            )
            .join("")}
        </ul>
        <p>
          <a href="${profile.githubUrl}" rel="noreferrer">GitHub</a> ·
          <a href="${profile.linkedinUrl}" rel="noreferrer">LinkedIn</a> ·
          <a href="mailto:${profile.email}">${profile.email}</a>
        </p>
      </section>
    `;
  }

  private backstageMarkup(): string {
    return `
      <div class="backstage" id="backstage" hidden>
        <div class="backstage-card" role="dialog" aria-labelledby="backstage-title" aria-modal="true">
          <h2 id="backstage-title">Backstage</h2>
          <p>The performance is a stack of HTML, CSS transforms and scroll-linked timelines. No hidden backend, no custom scroll engine — just a theatre built in the open.</p>
          <ul>
            <li>Lighting rig: scene accents and spotlights</li>
            <li>Fly system: sticky stages and scrubbed ScrollTriggers</li>
            <li>Prompt book: project notes kept separate from the scenery</li>
          </ul>
          <button class="btn" type="button" data-close-backstage>Return to the stage</button>
        </div>
      </div>
    `;
  }
}

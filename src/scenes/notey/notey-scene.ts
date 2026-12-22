import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy } from "../base-scene";
import "./notey.css";

export class NoteyScene extends BaseScene {
  readonly id = "notey";

  render(): string {
    const project = projectById.notey;
    return `
      <section class="scene scene--notey" id="notey" data-scene="notey">
        <div class="scene-pin">
          <div class="layer notey-world"></div>
          <svg class="note-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="22" y1="24" x2="48" y2="30"></line>
            <line x1="48" y1="30" x2="70" y2="22"></line>
            <line x1="48" y1="30" x2="40" y2="52"></line>
            <line x1="70" y1="22" x2="74" y2="48"></line>
          </svg>
          <article class="note-card" style="left:10%; top:16%"><small>/topic</small>A thought arrives before it is tidy.</article>
          <article class="note-card" style="left:38%; top:22%"><small>/meeting</small>Decisions, names, and the next step.</article>
          <article class="note-card" style="left:64%; top:14%"><small>/task</small>A checkbox finds its way home.</article>
          <article class="note-card" style="left:30%; top:46%"><small>vault</small>Linked notes settle into place.</article>
          <button class="mini-stage" type="button" data-easter="mini-stage" aria-label="A miniature theatre tucked into the scenery"></button>
          ${projectCopy({
            kicker: project.kicker,
            title: project.name,
            tagline: project.tagline,
            projectId: project.id,
            websiteUrl: project.websiteUrl,
          })}
        </div>
      </section>
    `;
  }

  initialise(root: HTMLElement, ctx: MotionContext): void {
    super.initialise(root, ctx);
    if (!ctx.reducedMotion) {
      gsap.set(this.qsa(".note-card"), { opacity: 0, y: 30, rotate: -4 });
      gsap.set(this.qs(".scene-copy"), { opacity: 0 });
      gsap.set(this.qsa(".note-links line"), { stroke: "rgba(232, 201, 154, 0)" });
    }
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.7,
      },
    });
    this.timeline
      .to(this.qsa(".note-card"), { opacity: 1, y: 0, rotate: 0, stagger: 0.08 }, 0.08)
      .to(this.qsa(".note-links line"), { stroke: "rgba(232, 201, 154, 0.7)", stagger: 0.05 }, 0.32)
      .to(this.qs(".scene-copy"), { opacity: 1 }, 0.55)
      .to(this.qsa(".note-card"), { y: ctx.isMobile ? -6 : -16, stagger: 0.04, ease: "none" }, 0.6);
  }
}

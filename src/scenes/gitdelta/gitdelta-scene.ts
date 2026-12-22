import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy } from "../base-scene";
import "./gitdelta.css";

export class GitDeltaScene extends BaseScene {
  readonly id = "gitdelta";

  render(): string {
    const project = projectById.gitdelta;
    return `
      <section class="scene scene--gitdelta" id="gitdelta" data-scene="gitdelta">
        <div class="scene-pin">
          <div class="layer delta-world"></div>
          <div class="delta-plane delta-plane--left"></div>
          <div class="delta-plane delta-plane--right"></div>
          <div class="delta-branch"></div>
          <div class="delta-mark">Δ</div>
          <div class="delta-chip delta-chip--old">before</div>
          <div class="delta-chip delta-chip--new">after</div>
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
      gsap.set(this.qs(".scene-copy"), { opacity: 0, y: 18 });
      gsap.set(this.qs(".delta-plane--left"), { x: 80 });
      gsap.set(this.qs(".delta-plane--right"), { x: -80 });
      gsap.set(this.qsa(".delta-chip"), { opacity: 0 });
    }
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.65,
      },
    });
    this.timeline
      .to(this.qs(".delta-plane--left"), { x: ctx.isMobile ? -12 : -40, rotate: -3, ease: "none" }, 0)
      .to(this.qs(".delta-plane--right"), { x: ctx.isMobile ? 12 : 40, rotate: 3, ease: "none" }, 0)
      .to(this.qs(".delta-branch"), { scaleY: 1.15, ease: "none" }, 0.1)
      .to(this.qs(".delta-mark"), { opacity: 0.55, scale: 1.08, ease: "none" }, 0.2)
      .to(this.qsa(".delta-chip"), { opacity: 1, stagger: 0.08 }, 0.38)
      .to(this.qs(".scene-copy"), { opacity: 1, y: 0 }, 0.55)
      .to(this.qs(".delta-plane--left"), { x: 0, rotate: 0 }, 0.78)
      .to(this.qs(".delta-plane--right"), { x: 0, rotate: 0 }, 0.78);
  }
}

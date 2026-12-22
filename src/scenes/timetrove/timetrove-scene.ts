import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy } from "../base-scene";
import "./timetrove.css";

export class TimeTroveScene extends BaseScene {
  readonly id = "timetrove";

  render(): string {
    const project = projectById.timetrove;
    return `
      <section class="scene scene--timetrove" id="timetrove" data-scene="timetrove">
        <div class="scene-pin">
          <div class="layer time-world"></div>
          <div class="time-ring"></div>
          <div class="clock clock-a" aria-hidden="true"></div>
          <div class="clock clock-b" aria-hidden="true"></div>
          <div class="clock clock-c" aria-hidden="true"></div>
          <div class="suspended" style="left:22%; top:12%"></div>
          <div class="suspended" style="left:58%; top:8%"></div>
          <div class="timeline-track"></div>
          <div class="time-bead" style="left:12%"></div>
          <div class="time-bead" style="left:28%"></div>
          <div class="time-bead" style="left:47%"></div>
          <div class="time-shadow"></div>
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
      gsap.set(this.qs(".scene-copy"), { opacity: 0, y: 20 });
    }
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    const beads = this.qsa<HTMLElement>(".time-bead");
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.7,
      },
    });

    this.timeline
      .to(this.qs(".clock-a"), { rotate: ctx.isMobile ? 80 : 160, ease: "none" }, 0)
      .to(this.qs(".clock-b"), { rotate: ctx.isMobile ? -50 : -120, ease: "none" }, 0)
      .to(this.qs(".clock-c"), { rotate: 90, ease: "none" }, 0)
      .to(this.qs(".time-ring"), { rotate: 40, scale: 1.06, ease: "none" }, 0)
      .to(this.qsa(".suspended"), { y: 36, stagger: 0.08, ease: "none" }, 0)
      .to(this.qs(".time-shadow"), { x: 80, ease: "none" }, 0);

    beads.forEach((bead, index) => {
      this.timeline!.to(bead, { x: 90 + index * 24, ease: "none" }, 0);
    });

    this.timeline.to(this.qs(".scene-copy"), { opacity: 1, y: 0, duration: 0.2 }, 0.45);
  }
}

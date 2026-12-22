import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy } from "../base-scene";
import "./actions-insights.css";

export class ActionsInsightsScene extends BaseScene {
  readonly id = "actions-insights";

  render(): string {
    const project = projectById["actions-insights"];
    return `
      <section class="scene scene--actions-insights" id="actions-insights" data-scene="actions-insights">
        <div class="scene-pin">
          <div class="layer lab-world"></div>
          <article class="lab-panel lab-a">
            <h3>Illustrative run</h3>
            <div class="bars" aria-hidden="true">
              <span style="height:40%"></span>
              <span style="height:70%"></span>
              <span style="height:55%"></span>
              <span style="height:86%"></span>
              <span style="height:48%"></span>
            </div>
          </article>
          <article class="lab-panel lab-b">
            <h3>Workflow board</h3>
            <div class="lab-row"><span>build</span><span>ready</span></div>
            <div class="lab-row"><span>test</span><span>review</span></div>
            <div class="lab-row"><span>report</span><span>queued</span></div>
          </article>
          <article class="lab-panel lab-c">
            <h3>Result stream</h3>
            <div class="lab-row"><span>suite.alpha</span><span>pass</span></div>
            <div class="lab-row"><span>suite.beta</span><span>inspect</span></div>
          </article>
          <p class="lab-note">Illustrative panels, not live project metrics</p>
          ${projectCopy({
            kicker: project.kicker,
            title: "Actions Insights",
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
      gsap.set(this.qsa(".lab-panel"), { opacity: 0, y: 24 });
      gsap.set(this.qs(".scene-copy"), { opacity: 0 });
    } else {
      gsap.set(this.qsa(".bars span"), { scaleY: 1 });
    }
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
      },
    });
    this.timeline
      .to(this.qs(".lab-a"), { opacity: 1, y: 0 }, 0.08)
      .to(this.qs(".lab-b"), { opacity: 1, y: 0 }, 0.2)
      .to(this.qs(".lab-c"), { opacity: 1, y: 0 }, 0.32)
      .to(this.qsa(".bars span"), { scaleY: 1, stagger: 0.04 }, 0.28)
      .to(this.qs(".scene-copy"), { opacity: 1 }, 0.55)
      .to(this.qs(".lab-b"), { y: ctx.isMobile ? -8 : -18, ease: "none" }, 0);
  }
}

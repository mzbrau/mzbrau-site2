import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy, technicianMarkup } from "../base-scene";
import "./fig.css";

const nodes = [
  { name: "Orders", meta: "prod", x: "12%", y: "18%" },
  { name: "Catalog", meta: "staging", x: "70%", y: "16%" },
  { name: "Billing", meta: "prod", x: "8%", y: "52%" },
  { name: "Identity", meta: "dev", x: "74%", y: "50%" },
  { name: "Gateway", meta: "prod", x: "38%", y: "12%" },
];

export class FigScene extends BaseScene {
  readonly id = "fig";

  render(): string {
    const project = projectById.fig;
    return `
      <section class="scene scene--fig" id="fig" data-scene="fig">
        <div class="scene-pin">
          <div class="layer fig-room"></div>
          <div class="fig-grid"></div>
          <svg class="fig-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="50" y1="42" x2="18" y2="24"></line>
            <line x1="50" y1="42" x2="78" y2="22"></line>
            <line x1="50" y1="42" x2="16" y2="56"></line>
            <line x1="50" y1="42" x2="82" y2="54"></line>
            <line x1="50" y1="42" x2="46" y2="18"></line>
          </svg>
          ${nodes
            .map(
              (node) => `
            <article class="fig-node" style="left:${node.x};top:${node.y}">
              <strong>${node.name}</strong>
              <span>${node.meta} · settings</span>
            </article>`,
            )
            .join("")}
          <div class="fig-core">Fig<div class="fig-pulse"></div></div>
          ${projectCopy({
            kicker: project.kicker,
            title: project.name,
            tagline: project.tagline,
            projectId: project.id,
            websiteUrl: project.websiteUrl,
          })}
          ${technicianMarkup()}
        </div>
      </section>
    `;
  }

  initialise(root: HTMLElement, ctx: MotionContext): void {
    super.initialise(root, ctx);
    if (!ctx.reducedMotion) {
      gsap.set(this.qsa(".fig-node"), { opacity: 0, scale: 0.86 });
      gsap.set(this.qs(".fig-core"), { opacity: 0, scale: 0.7 });
      gsap.set(this.qs(".scene-copy"), { opacity: 0, y: 24 });
      gsap.set(this.qsa(".fig-links line"), { stroke: "rgba(94, 224, 208, 0)" });
    }
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    const nodesEls = this.qsa<HTMLElement>(".fig-node");
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.65,
      },
    });

    nodesEls.forEach((node, index) => {
      const dx = index % 2 === 0 ? -80 : 80;
      this.timeline!.fromTo(
        node,
        { x: dx, y: 40, opacity: 0 },
        { x: 0, y: 0, opacity: 1, duration: 0.18 },
        0.05 + index * 0.05,
      );
    });

    this.timeline
      .to(this.qsa(".fig-links line"), { stroke: "rgba(94, 224, 208, 0.7)", stagger: 0.05 }, 0.28)
      .to(this.qs(".fig-core"), { opacity: 1, scale: 1, duration: 0.2 }, 0.48)
      .to(this.qs(".fig-pulse"), { opacity: 1, scale: 1.12, duration: 0.16 }, 0.58)
      .to(this.qs(".scene-copy"), { opacity: 1, y: 0, duration: 0.2 }, 0.62)
      .to(this.qs(".fig-grid"), { y: ctx.isMobile ? -10 : -28, ease: "none" }, 0);
  }
}

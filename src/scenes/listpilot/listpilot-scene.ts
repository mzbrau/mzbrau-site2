import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { projectById } from "../../data/projects";
import { BaseScene, projectCopy } from "../base-scene";
import "./listpilot.css";

const tokens = [
  { x: 18, y: 22 },
  { x: 72, y: 18 },
  { x: 40, y: 30 },
  { x: 60, y: 44 },
  { x: 24, y: 50 },
  { x: 80, y: 36 },
  { x: 48, y: 16 },
  { x: 33, y: 40 },
];

export class ListPilotScene extends BaseScene {
  readonly id = "listpilot";

  render(): string {
    const project = projectById.listpilot;
    return `
      <section class="scene scene--listpilot" id="listpilot" data-scene="listpilot">
        <div class="scene-pin">
          <div class="layer aisle-world"></div>
          <div class="aisle" style="left:12%"></div>
          <div class="aisle" style="left:32%"></div>
          <div class="aisle" style="left:52%"></div>
          <div class="aisle" style="left:72%"></div>
          <div class="path-line"></div>
          ${tokens
            .map(
              (token, index) =>
                `<div class="token" data-slot="${index}" style="left:${token.x}%; top:${token.y}%"></div>`,
            )
            .join("")}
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

  createTimeline(ctx: MotionContext): void {
    const tokens = this.qsa<HTMLElement>(".token");
    const stage = this.qs<HTMLElement>(".scene-pin");
    const organise = () => {
      tokens.forEach((token, index) => {
        const startX = Number.parseFloat(token.style.left);
        const startY = Number.parseFloat(token.style.top);
        const endX = 18 + (index % 4) * 16;
        const endY = 22 + Math.floor(index / 4) * 12;
        token.dataset.dx = String(((endX - startX) / 100) * stage.clientWidth);
        token.dataset.dy = String(((endY - startY) / 100) * stage.clientHeight);
      });
    };

    organise();

    if (ctx.reducedMotion) {
      tokens.forEach((token) => {
        token.style.transform = `translate(${token.dataset.dx}px, ${token.dataset.dy}px)`;
      });
      return;
    }

    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.65,
      },
    });
    gsap.set(this.qs(".scene-copy"), { opacity: 0 });
    this.timeline.to(this.qs(".path-line"), { scaleX: 1, duration: 0.25 }, 0.15);
    tokens.forEach((token) => {
      this.timeline!.to(
        token,
        {
          x: () => Number(token.dataset.dx),
          y: () => Number(token.dataset.dy),
          duration: 0.35,
        },
        0.28,
      );
    });
    this.timeline.to(this.qs(".scene-copy"), { opacity: 1 }, 0.62);
  }
}

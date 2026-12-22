import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { profile } from "../../data/profile";
import { BaseScene, technicianMarkup } from "../base-scene";
import "./opening.css";

export class OpeningScene extends BaseScene {
  readonly id = "opening";

  render(): string {
    return `
      <section class="scene scene--opening" id="opening" data-scene="opening">
        <div class="scene-pin">
          <div class="layer opening-void"></div>
          <div class="layer">
            <div class="opening-arch"></div>
            <div class="opening-floor"></div>
          </div>
          <div class="opening-spot"></div>
          <div class="curtain curtain--left"></div>
          <div class="curtain curtain--right"></div>
          <div class="opening-copy">
            <p class="kicker">A digital theatre</p>
            <h1>${profile.name}</h1>
            <p class="role">${profile.role}</p>
            <p class="lede">${profile.introduction}</p>
            <a class="scroll-cue" href="#fig">Scroll to begin</a>
          </div>
          ${technicianMarkup()}
          <div class="layer opening-apron"></div>
        </div>
      </section>
    `;
  }

  initialise(root: HTMLElement, ctx: MotionContext): void {
    super.initialise(root, ctx);
    if (ctx.reducedMotion) return;

    gsap.set(".curtain--left", { xPercent: 0 });
    const intro = gsap.timeline({ defaults: { ease: "power2.out" } });
    intro
      .to(this.qs(".opening-spot"), { opacity: 1, duration: 1.1 }, 0.15)
      .to(this.qs(".curtain--left"), { xPercent: -92, duration: 1.6 }, 0.45)
      .to(this.qs(".curtain--right"), { xPercent: 92, duration: 1.6 }, 0.45)
      .to(this.qs(".opening-copy"), { opacity: 1, duration: 0.9 }, 1.15);
    this.cleanups.push(() => intro.kill());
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
      .to(this.qs(".opening-copy"), { y: -40, opacity: 0.15, ease: "none" }, 0)
      .to(this.qs(".opening-arch"), { scale: 1.08, y: 30, ease: "none" }, 0)
      .to(this.qs(".opening-spot"), { opacity: 0.35, scale: 1.2, ease: "none" }, 0)
      .to(this.qs(".opening-floor"), { y: 40, ease: "none" }, 0);
  }
}

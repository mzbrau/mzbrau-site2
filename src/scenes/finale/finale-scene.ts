import { gsap } from "../../app/animation-manager";
import type { MotionContext } from "../../app/animation-manager";
import { profile } from "../../data/profile";
import { BaseScene, technicianMarkup } from "../base-scene";
import "./finale.css";

export class FinaleScene extends BaseScene {
  readonly id = "finale";
  private bows = 0;

  render(): string {
    return `
      <section class="scene scene--finale" id="finale" data-scene="finale">
        <div class="scene-pin">
          <div class="layer finale-world"></div>
          <button class="finale-spot" type="button" data-easter="spotlight" aria-label="Final spotlight"></button>
          <div class="finale-copy">
            <p class="kicker">Curtain call</p>
            <h2>${profile.closing}</h2>
            <p>The projects remain open. The next conversation can start anywhere.</p>
            <div class="finale-links">
              <a class="btn btn-primary" href="${profile.githubUrl}" rel="noreferrer">GitHub</a>
              <a class="btn" href="${profile.linkedinUrl}" rel="noreferrer">LinkedIn</a>
              <a class="btn" href="mailto:${profile.email}">Email</a>
              <a class="btn" href="#programme">Programme</a>
            </div>
            <p class="encore" hidden></p>
          </div>
          ${technicianMarkup()}
        </div>
      </section>
    `;
  }

  initialise(root: HTMLElement, ctx: MotionContext): void {
    super.initialise(root, ctx);
    const encore = this.qs<HTMLElement>(".encore");
    const spot = this.qs<HTMLButtonElement>("[data-easter='spotlight']");
    const onBow = () => {
      this.bows += 1;
      if (this.bows >= 3) {
        encore.hidden = false;
        encore.textContent = "One more bow — thank you for staying until the lights.";
      }
    };
    spot.addEventListener("click", onBow);
    this.cleanups.push(() => spot.removeEventListener("click", onBow));
  }

  createTimeline(ctx: MotionContext): void {
    if (ctx.reducedMotion) return;
    gsap.set(this.qs(".finale-copy"), { opacity: 0, y: 16 });
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: this.root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
      },
    });
    this.timeline
      .fromTo(this.qs(".finale-spot"), { opacity: 0.2 }, { opacity: 1, ease: "none" }, 0)
      .to(this.qs(".finale-copy"), { opacity: 1, y: 0 }, 0.35);
  }
}

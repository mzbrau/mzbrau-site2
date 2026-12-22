import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export interface MotionContext {
  reducedMotion: boolean;
  isMobile: boolean;
}

export function readMotionContext(): MotionContext {
  return {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    isMobile: window.matchMedia("(max-width: 860px)").matches,
  };
}

export function refreshScroll(): void {
  ScrollTrigger.refresh();
}

export type SceneTimeline = gsap.core.Timeline;

export { gsap, ScrollTrigger };

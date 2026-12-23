import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { Director } from "./director";
import type { PlacardCopy } from "./house";
import { Production } from "./production";
import { CHANGES, momentAt, type Moment } from "./score";
import { clamp, lerp } from "./timing";

export interface StageOptions {
  canvas: HTMLCanvasElement;
  veil: HTMLElement;
  sections: HTMLElement[];
  cards: PlacardCopy[];
  /** Hold still pictures instead of motion. */
  still: boolean;
  onMoment: (moment: Moment) => void;
  onPick: (projectId: string) => void;
}

/** Runs the renderer, the audience's view, and the clock. */
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private camera = new THREE.PerspectiveCamera(36, 1, 0.3, 60);
  private production: Production;
  private director: Director;
  private options: StageOptions;
  private pointer = new THREE.Vector2();
  private pointerGoal = new THREE.Vector2();
  private pointerSeen = -10;
  private raycaster = new THREE.Raycaster();
  private spotPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.6);
  private ready: Promise<void>;
  private clock = 0;
  private overture = 0;
  private last = 0;
  private slow = 0;
  private counted = 0;
  private ratio: number;
  private dirty = true;

  constructor(options: StageOptions) {
    this.options = options;
    const lite = window.matchMedia("(max-width: 860px), (pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ratio = Math.min(window.devicePixelRatio, lite ? 1.4 : 1.75);

    const manager = new THREE.LoadingManager();
    const loaded = new Promise<void>((resolve) => {
      manager.onLoad = resolve;
    });
    const loader = new THREE.TextureLoader(manager);
    const pictures: THREE.Texture[] = [];
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.production = new Production(
      {
        environment,
        load: (url) => {
          const texture = loader.load(url);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 8;
          pictures.push(texture);
          return texture;
        },
      },
      options.cards,
      lite,
    );
    this.director = new Director(options.sections, options.still);

    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: lite ? 2 : 4,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.production.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.6, 0.95);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("scroll", this.touch, { passive: true });
    window.addEventListener("pointermove", this.track, { passive: true });
    document.addEventListener("click", this.pick);

    this.ready = this.prepare(loaded, pictures);
  }

  /** Resolves when the first frame can be shown without a hitch. */
  whenReady(): Promise<void> {
    return this.ready;
  }

  private async prepare(loaded: Promise<void>, pictures: THREE.Texture[]): Promise<void> {
    const patience = new Promise<void>((resolve) => window.setTimeout(resolve, 8000));
    await Promise.race([loaded, patience]);
    for (const picture of [...pictures, ...this.production.house.textures]) {
      if (picture.image) this.renderer.initTexture(picture);
    }
    this.production.reveal();
    await this.renderer.compileAsync(this.production.scene, this.camera);
    this.director.settle();
    this.draw(0);
  }

  start(): void {
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  /** Re-reads section positions after layout changes. */
  measure(): void {
    this.director.measure();
    this.dirty = true;
  }

  get moment(): Moment {
    return momentAt(this.director.t);
  }

  /** Development aid: freeze the show on one instant. */
  hold(t: number | null): void {
    this.held = t;
  }
  private held: number | null = null;

  private touch = (): void => {
    this.dirty = true;
  };

  private resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    // Hold the width of a set in view on narrow screens.
    const across = Math.tan((38 / 2) * THREE.MathUtils.DEG2RAD);
    const vertical = 2 * Math.atan(across / this.camera.aspect) * THREE.MathUtils.RAD2DEG;
    this.camera.fov = clamp(vertical, 36, 74);
    // Lift the picture so the stage sits above the caption.
    this.camera.setViewOffset(width, height, 0, height * 0.075, width, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.ratio);
    this.composer.setSize(width, height);
    this.measure();
  };

  private track = (event: PointerEvent): void => {
    if (event.pointerType === "touch") return;
    this.pointerGoal.set(
      (event.clientX / window.innerWidth) * 2 - 1,
      -(event.clientY / window.innerHeight) * 2 + 1,
    );
    this.pointerSeen = this.clock;
    const overUi = (event.target as HTMLElement).closest?.("a, button, .programme, [role='dialog']");
    const playing = this.moment.s === null && this.moment.act > 0;
    document.documentElement.classList.toggle(
      "is-pointing",
      !overUi && playing && this.hit(this.pointerGoal) !== null,
    );
  };

  private hit(at: THREE.Vector2): string | null {
    this.raycaster.setFromCamera(at, this.camera);
    const found = this.raycaster.intersectObjects(
      this.production.pickable.filter((item) => {
        let node: THREE.Object3D | null = item;
        while (node) {
          if (!node.visible) return false;
          node = node.parent;
        }
        return true;
      }),
      false,
    );
    return found.length ? String(found[0].object.userData.project) : null;
  }

  private pick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, .programme, .panel-backdrop, [role='dialog'], .backstage")) return;
    if (this.moment.s !== null || this.moment.act === 0) return;
    const at = new THREE.Vector2(
      (event.clientX / window.innerWidth) * 2 - 1,
      -(event.clientY / window.innerHeight) * 2 + 1,
    );
    const project = this.hit(at);
    if (project) this.options.onPick(project);
  };

  private tick = (time: number): void => {
    const raw = (time - this.last) / 1000;
    this.last = time;
    const dt = Math.min(raw, 0.05);
    const covered = window.scrollY > this.coveredFrom();
    if (covered) return;
    if (this.options.still && !this.dirty && this.director.veil === 0) return;
    this.dirty = false;
    this.draw(dt);
    this.watchPace(raw);
  };

  private coveredFrom(): number {
    const last = this.options.sections[this.options.sections.length - 1];
    return last.offsetTop + last.offsetHeight;
  }

  private draw(dt: number): void {
    this.clock += dt;
    this.overture = this.options.still ? 1 : Math.min(1, this.overture + dt / 3.4);
    if (this.held === null) this.director.update(dt);
    else this.director.t = this.held;
    if (this.options.still && this.director.veil > 0) this.dirty = true;

    const drift = this.options.still ? 0 : 1 - Math.exp(-dt * 2.6);
    const idle = this.clock - this.pointerSeen > 6;
    const goalX = idle ? Math.sin(this.clock * 0.35) * 0.22 : this.pointerGoal.x;
    const goalY = idle ? 0.2 + Math.sin(this.clock * 0.5) * 0.1 : this.pointerGoal.y;
    this.pointer.x = lerp(this.pointer.x, goalX, drift);
    this.pointer.y = lerp(this.pointer.y, goalY, drift);

    // The follow-spot operator tracks the audience's pointer, a little behind it.
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const mark = this.production.rig.followTarget;
    const moment = this.moment;
    this.spotPlane.constant = moment.act === 0 ? -0.4 : 1.6;
    if (this.raycaster.ray.intersectPlane(this.spotPlane, spotAt)) {
      mark.set(clamp(spotAt.x, -4.4, 4.4), clamp(spotAt.y, 0.9, 4.6), spotAt.z);
    }

    this.production.apply({
      t: this.director.t,
      now: this.options.still ? 1.2 : this.clock,
      overture: this.overture,
      camera: this.camera,
      pointer: this.pointer,
    });
    this.options.veil.style.opacity = String(this.director.veil);
    this.options.onMoment(moment);
    this.composer.render();
  }

  /** Trades resolution, then bloom, for a steady frame rate on slower machines. */
  private watchPace(raw: number): void {
    if (raw > 0.25) return;
    this.slow += raw;
    this.counted += 1;
    if (this.counted < 80) return;
    const average = this.slow / this.counted;
    this.slow = 0;
    this.counted = 0;
    if (average < 1 / 42) return;
    if (this.ratio > 0.8) {
      this.ratio = Math.max(0.75, this.ratio * 0.8);
      this.resize();
    } else {
      this.bloom.enabled = false;
    }
  }
}

const spotAt = new THREE.Vector3();

/** True once the incoming act's caption should be readable. */
export function captionAct(moment: Moment): number | null {
  if (moment.s === null) return moment.act;
  if (moment.s < 0.15) return moment.act;
  if (moment.s > CHANGES[moment.act] - 0.75) return moment.act + 1;
  return null;
}

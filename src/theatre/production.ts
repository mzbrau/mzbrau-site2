import * as THREE from "three";
import type { Workshop } from "./carpentry";
import { Crew, type Path } from "./crew";
import { CENTRE_Z, House, type PlacardCopy } from "./house";
import { look, Rig, type Levels, type Look } from "./lighting";
import { ACTS, CHANGES, momentAt } from "./score";
import {
  ActionsSet,
  FigSet,
  FinaleSet,
  GhostLight,
  GitDeltaSet,
  ListPilotSet,
  NoteySet,
  TimeTroveSet,
  type StageSet,
} from "./sets";
import { clamp, easeIn, easeOut, heavy, lerp, pulse, ramp, shudder, track } from "./timing";

const OFF = 12.5;

const LOOKS: Look[] = [
  look("#ffe2b8", "#8fa8ff", "#8fa8ff", "#28345e", "#0b1026"),
  look("#fff0dc", "#34e0cf", "#2f7dff", "#1fb5a8", "#072a3a"),
  look("#ffe0b0", "#ff9a3c", "#ff5e3a", "#ff8a2a", "#3a1430"),
  look("#fff1e6", "#ff4f86", "#3df0a0", "#5a3f8f", "#141233"),
  look("#eef2ff", "#4d7dff", "#8d5bff", "#2f62ff", "#0a1038"),
  look("#fff0d8", "#ff7a3c", "#ffc24d", "#ff7d45", "#2a4a63"),
  look("#ffe8c4", "#ffb45e", "#6b6bff", "#7a4fae", "#10112e"),
  look("#fff0d0", "#ffcf70", "#ff4f6e", "#ffab3d", "#4a1230"),
];

interface Shot {
  from: [number, number, number];
  to: [number, number, number];
  aim: [number, number, number];
  /** Extra metres to step back on portrait screens, for sets wider than the frame. */
  portraitStep?: number;
}

/** Slow moves from a seat in the stalls: each act gets its own drift and push. */
const SHOTS: Shot[] = [
  { from: [0, 3.6, 18.4], to: [0, 2.7, 14.6], aim: [0, 3.35, 0] },
  { from: [-1.5, 2.5, 11.2], to: [1.1, 2.3, 9.6], aim: [0, 2.45, -2] },
  { from: [1.7, 2.3, 11], to: [-0.9, 2.5, 9.5], aim: [0, 2.4, -2] },
  { from: [0, 2.6, 11.8], to: [0.5, 2.5, 9.5], aim: [0.1, 2.75, -2] },
  { from: [-1.2, 2, 11.2], to: [1, 2.3, 9.8], aim: [0, 2.5, -2], portraitStep: 2.4 },
  { from: [-1.8, 2.4, 11], to: [1.5, 2.3, 9.8], aim: [0, 2.35, -2] },
  { from: [1.4, 2.8, 11.2], to: [-0.8, 2.5, 9.9], aim: [0, 2.6, -2] },
  { from: [0, 2.3, 11.6], to: [0, 2.9, 15], aim: [0, 2.8, 0] },
];
const WIDE: [number, number, number] = [0, 2.7, 13.4];
const WIDE_AIM: [number, number, number] = [0, 2.75, -1];

const dark = (): Levels => ({
  house: 0,
  foot: 0,
  key: 0,
  top: 0,
  back: 0,
  cyc: 0,
  blue: 0,
  follow: 0,
  trap: 0,
});

export interface Frame {
  t: number;
  /** Real seconds, for things that never stop: clocks, breath, confetti. */
  now: number;
  /** 0..1 as the house first opens. */
  overture: number;
  camera: THREE.PerspectiveCamera;
  /** Audience pointer in -1..1. */
  pointer: THREE.Vector2;
}

/** Everything behind (and in front of) the curtain, and the cues that move it. */
export class Production {
  readonly scene = new THREE.Scene();
  readonly rig: Rig;
  readonly house: House;
  readonly pickable: THREE.Object3D[] = [];
  private crew = new Crew();
  private ghost: GhostLight;
  private fig: FigSet;
  private time: TimeTroveSet;
  private delta: GitDeltaSet;
  private actions: ActionsSet;
  private list: ListPilotSet;
  private notey: NoteySet;
  private finale: FinaleSet;
  private sets: StageSet[];
  private mix: Look = look("#fff", "#fff", "#fff", "#000", "#000");
  private levels = dark();
  private aim = new THREE.Vector3();
  private seat = new THREE.Vector3();

  constructor(shop: Workshop, cards: PlacardCopy[], lite: boolean) {
    this.scene.background = new THREE.Color("#040305");
    this.scene.fog = new THREE.Fog("#040305", 20, 42);
    this.rig = new Rig(lite);
    this.house = new House(shop.environment, cards);
    this.ghost = new GhostLight(shop);
    this.fig = new FigSet(shop);
    this.time = new TimeTroveSet(shop);
    this.delta = new GitDeltaSet(shop);
    this.actions = new ActionsSet(shop);
    this.list = new ListPilotSet(shop);
    this.notey = new NoteySet(shop);
    this.finale = new FinaleSet(shop);
    this.sets = [
      this.ghost,
      this.fig,
      this.time,
      this.delta,
      this.actions,
      this.list,
      this.notey,
      this.finale,
    ];
    this.scene.add(this.rig.group, this.house.group, this.crew.group);
    for (const set of this.sets) {
      this.scene.add(set.group);
      set.group.traverse((child) => {
        if (child.userData.project) this.pickable.push(child);
      });
    }
  }

  /** Shows everything at once so shaders and textures are ready before curtain up. */
  reveal(): void {
    for (const set of this.sets) set.group.visible = true;
    this.crew.group.children.forEach((hand) => {
      hand.visible = true;
    });
  }

  /** Places the entire stage for one instant of the show. */
  apply(frame: Frame): void {
    const { act, u, s } = momentAt(frame.t);
    this.reset();
    Object.assign(this.levels, dark());

    if (s === null) this.playAct(act, u, frame);
    else this.playChange(act, s, frame);

    // A wide iris for the title, closing down as the curtain goes.
    this.rig.followIris = act === 0 ? lerp(0.21, 0.1, ramp(s ?? 0, 0, 1.6)) : 0.1;
    this.point(act, u, s, frame);
    this.rig.set(this.mix, this.levels, frame.now);
    this.house.setHouseLights(this.levels.house, this.levels.foot);
  }

  private reset(): void {
    for (const set of this.sets) {
      set.group.visible = false;
      set.group.position.set(0, 0, CENTRE_Z);
      set.group.rotation.set(0, 0, 0);
    }
    this.crew.clear();
    this.house.revolve.rotation.y = 0;
    this.house.trapLid.position.y = -0.062;
    this.rig.practical.position.set(0, -1.3, CENTRE_Z + 0.6);
    this.delta.part(0);
    this.actions.hang([0, 0, 0], [0, 0, 0]);
    this.finale.sign.position.y = 3.55;
  }

  private setLook(from: number, to: number, p: number): void {
    const a = LOOKS[from];
    const b = LOOKS[to];
    this.mix.key.lerpColors(a.key, b.key, p);
    this.mix.left.lerpColors(a.left, b.left, p);
    this.mix.right.lerpColors(a.right, b.right, p);
    this.mix.cycLow.lerpColors(a.cycLow, b.cycLow, p);
    this.mix.cycHigh.lerpColors(a.cycHigh, b.cycHigh, p);
  }

  private playAct(act: number, u: number, { now, overture }: Frame): void {
    this.setLook(act, act, 0);
    const set = this.sets[act];
    const level = this.levels;
    this.house.setCard(act, act, 0, act === 0 ? 0.6 : 0.7);
    this.house.setAudience(0, now);

    if (act === 0) {
      // House to half, house out, as the audience leans in.
      const settle = ramp(u, 0.1, 0.85);
      this.house.setCurtain(() => 0);
      level.house = lerp(0.85, 0.03, settle) * lerp(0.35, 1, overture);
      level.foot = lerp(0.5, 1, settle) * overture;
      level.follow = ramp(overture, 0.35, 0.6) * lerp(0.75, 1, settle);
      level.key = 0.05 * overture;
      return;
    }

    set.group.visible = true;
    level.key = 0.7;
    level.top = 1;
    level.back = 1;
    level.cyc = 1;
    level.follow = 0.1;
    level.foot = 0.1;

    if (act === ACTS.length - 1) {
      const close = (lag: number) => 1 - ramp(u - lag * 0.035, 0.6, 0.9, heavy);
      this.house.setCurtain(close);
      const shut = 1 - close(0);
      level.house = ramp(u, 0.72, 1) * 0.6;
      level.foot = lerp(0.25, 1, shut);
      level.back = 1 - shut * 0.7;
      level.follow = lerp(0.3, 0.75, shut);
      this.house.setAudience(ramp(u, 0.03, 0.22), now);
      // The company bows on its own beat, not the scrollbar's.
      const beat = now % 5.2;
      this.crew.callBows(pulse(beat, 0.6, 1.3, 2.3, 3.1), now);
    } else {
      this.house.setCurtain(() => 1);
      this.stand(act, u);
    }
    set.perform(u, 1, now);
  }

  /** Resting marks that depend on progress through an act. */
  private stand(act: number, u: number): void {
    if (act === 5) this.list.trolley.position.x = this.list.trolleyX(u);
  }

  private playChange(act: number, s: number, frame: Frame): void {
    const { now } = frame;
    const D = CHANGES[act];
    const next = act + 1;
    const level = this.levels;

    // LX: a slow fade that lets the backcloth linger, blues for the crew,
    // a held breath of true black, then the special snaps on and the state builds.
    const up = D - 1.5;
    this.setLook(act, next, ramp(s, D * 0.4, D * 0.55));
    level.key = 0.7 * (1 - ramp(s, 0, 1.2, easeOut)) + 0.7 * ramp(s, up + 0.35, D);
    level.top = (1 - ramp(s, 0.25, 1.5)) + ramp(s, up, up + 0.14, easeOut);
    level.back = (1 - ramp(s, 0.5, 1.9)) + ramp(s, up + 0.55, D);
    level.cyc = (1 - ramp(s, 0.9, 2.5, easeIn)) + ramp(s, up + 0.3, D);
    level.blue = pulse(s, 1.3, 2.4, up - 1.15, up - 0.5);
    level.follow = 0.1 * (1 - ramp(s, 0, 0.5)) + 0.1 * ramp(s, D - 0.5, D);
    level.foot = 0.1 * (1 - ramp(s, 0, 1)) + 0.1 * ramp(s, D - 0.8, D);

    const outPower = 1 - ramp(s, 0.35, 0.95);
    const inPower = ramp(s, D - 1, D - 0.1);
    const leaving = this.sets[act];
    const arriving = this.sets[next];
    this.house.setCurtain(() => 1);
    this.house.setAudience(0, now);
    this.house.setCard(
      act,
      next,
      ramp(s, D * 0.42, D * 0.58),
      0.7 * (level.key + level.blue * 0.35),
    );

    const cues = [
      () => this.overture(s, D, now),
      () => this.turnRevolve(s),
      () => this.joinHalves(s, now),
      () => this.flyIn(s, now),
      () => this.setShop(s, D, now),
      () => this.raiseTrap(s, now),
      () => this.companyCall(s, D, now),
    ];
    cues[act]();

    if (leaving.group.visible) leaving.perform(act === 0 ? 0 : 1, act === 0 ? 1 : outPower, now);
    if (arriving.group.visible) arriving.perform(0, inPower, now);
  }

  /* ----------------------------------------------------------------- Crew work */

  /** Hand walks on, sets a shoulder to the piece, and drives it off. */
  private pushOff(
    i: number,
    s: number,
    z: number,
    side: -1 | 1,
    edge: (s: number) => number,
    walkOn: number,
    start: number,
    now: number,
  ): void {
    const reach = 0.5;
    const path: Path = (q) =>
      q < start
        ? [track(q, [[walkOn, side * 10.4], [start - 0.35, edge(start) + side * reach]]), z]
        : [edge(q) + side * reach, z];
    this.crew.send(i, s, path, { push: ramp(s, start - 0.4, start + 0.1) }, now, (-side * Math.PI) / 2);
  }

  /** Hand drives a piece onto its mark, kicks the brake and clears. */
  private pushOn(
    i: number,
    s: number,
    z: number,
    side: -1 | 1,
    edge: (s: number) => number,
    stop: number,
    clear: number,
    now: number,
  ): void {
    const reach = 0.5;
    const path: Path = (q) =>
      q < stop + 0.3
        ? [edge(q) + side * reach, z]
        : [track(q, [[stop + 0.3, edge(stop) + side * reach], [clear, side * 10.6]]), z];
    this.crew.send(i, s, path, { push: 1 - ramp(s, stop - 0.1, stop + 0.3) }, now, (-side * Math.PI) / 2);
  }

  /* -------------------------------------------------------------------- Changes */

  /** Curtain up on a bare stage and its ghost light; the first wagon rolls on. */
  private overture(s: number, D: number, now: number): void {
    const level = this.levels;
    const open = (lag: number) => ramp(s - lag * 0.5, 1.1, 5, heavy);
    this.house.setCurtain(open);

    const shine = pulse(s, 1.4, 3.6, 7.2, 8.6);
    level.key = 0.05 * (1 - ramp(s, 0, 1)) + 0.7 * ramp(s, D - 1.15, D);
    level.top = ramp(s, D - 1.5, D - 1.36, easeOut);
    level.back = shine * 0.42 + ramp(s, D - 0.95, D);
    level.cyc = shine * 0.7 + ramp(s, D - 1.2, D);
    level.follow = 1 - ramp(s, 0.2, 1.3) + 0.1 * ramp(s, D - 0.5, D);
    level.foot = 1 - ramp(s, 1.4, 4.4) * 0.92 - ramp(s, D - 2.6, D - 2) * 0.08 + 0.1 * ramp(s, D - 0.8, D);
    level.house = 0.03 * (1 - ramp(s, 0, 1));
    level.blue = pulse(s, 3, 5.4, D - 2.65, D - 2);

    const ghostX = (q: number) => ramp(q, 6.3, 8.5, heavy) * OFF;
    if (s < 8.5) {
      this.ghost.group.visible = true;
      this.ghost.slide(ghostX(s));
      this.rig.practical.position.set(ghostX(s), 1.9, CENTRE_Z + 0.25);
      level.trap = 0.42 * ramp(s, 0.4, 1.2);
      this.pushOff(0, s, CENTRE_Z, -1, (q) => ghostX(q) - 0.3, 3.9, 6.3, now);
    }

    const stop = 9.2;
    const figX = (q: number) => lerp(-OFF, 0, ramp(q, 6.4, stop, heavy));
    if (s > 6.4) {
      this.fig.group.visible = true;
      this.fig.slide(figX(s), shudder(s, stop, 0.007));
    }
    const edge = (q: number) => figX(q) - this.fig.half;
    if (s > 6.3) {
      this.pushOn(1, s, -2.3, -1, edge, stop, D - 1.7, now);
      this.pushOn(2, s, -0.9, -1, edge, stop, D - 1.8, now);
    }
  }

  /** The whole stage turns: Fig goes round the back, TimeTrove comes round the front. */
  private turnRevolve(s: number): void {
    const level = this.levels;
    const angle = ramp(s, 1.7, 6.6, heavy) * Math.PI;
    // Done in view, half-lit, because it is too good to hide.
    const view = pulse(s, 1, 2, 5.6, 6.9);
    level.back = Math.max(level.back, view * 0.9);
    level.cyc = Math.max(level.cyc, view * 0.62);
    level.key = Math.max(level.key, view * 0.16);
    level.blue *= 0.45;

    this.house.revolve.rotation.y = angle;
    this.fig.group.visible = angle < Math.PI * 0.985;
    this.fig.group.rotation.y = angle;
    this.time.group.visible = angle > 0.02;
    this.time.group.rotation.y = angle - Math.PI;
  }

  /** The clock is struck; two half-sets meet at the seam. */
  private joinHalves(s: number, now: number): void {
    const timeX = (q: number) => ramp(q, 2.5, 4.9, heavy) * OFF;
    if (s < 4.9) {
      this.time.group.visible = true;
      this.time.slide(timeX(s), -shudder(s, 2.5, 0.004));
      this.pushOff(0, s, -2.3, -1, (q) => timeX(q) - this.time.half, 1, 2.5, now);
      this.pushOff(1, s, -0.9, -1, (q) => timeX(q) - this.time.half, 1.15, 2.5, now);
    }
    const stop = 7.1;
    const gap = (q: number) => lerp(9.5, 0, ramp(q, 4.5, stop, heavy));
    if (s > 4.5) {
      this.delta.group.visible = true;
      this.delta.part(gap(s), shudder(s, stop, 0.006));
      this.pushOn(2, s, -1.6, -1, (q) => this.delta.edge(-1, gap(q)), stop, 8.2, now);
      this.pushOn(3, s, -1.6, 1, (q) => this.delta.edge(1, gap(q)), stop, 8.2, now);
      // A spark of the special as the seam closes.
      this.levels.back = Math.max(this.levels.back, pulse(s, stop - 0.12, stop, stop + 0.05, stop + 0.6) * 0.3);
    }
  }

  /** The halves part, and the next set drops in on three line sets. */
  private flyIn(s: number, now: number): void {
    const gap = (q: number) => ramp(q, 2.2, 4.5, heavy) * 9.5;
    if (s < 4.5) {
      this.delta.group.visible = true;
      this.delta.part(gap(s), -shudder(s, 2.2, 0.004));
      const pull = (i: number, side: -1 | 1) => {
        // Pulled from the outside edge: hands walk on, then lead it off.
        const path: Path = (q) =>
          q < 2.2
            ? [track(q, [[0.9, side * 10.4], [1.9, this.delta.edge(side, 0) + side * 0.5]]), -1.6]
            : [this.delta.edge(side, gap(q)) + side * 0.5, -1.6];
        this.crew.send(i, s, path, { push: 0.35 * ramp(s, 1.8, 2.3) }, now, (-side * Math.PI) / 2);
      };
      pull(0, -1);
      pull(1, 1);
    }
    if (s > 3.4) {
      this.actions.group.visible = true;
      const stops = [7.1, 6.7, 7.4];
      const drops = stops.map((stop, i) => lerp(8.5, 0, ramp(s, 3.5 + i * 0.25, stop, heavy)));
      const sway = stops.map((stop, i) => {
        const moving = pulse(s, 3.5, 5, stop - 0.3, stop + 1.2);
        return Math.sin(s * 2.3 + i * 2) * 0.022 * moving + shudder(s, stop, 0.02, 6);
      });
      this.actions.hang(drops, sway);
    }
    // The flyman's spotter waits at the wing and beckons it down.
    const spotter: Path = (q) => [
      track(q, [[2.6, 10.4], [4.5, 3.3], [7.1, 3.3], [8.2, 10.6]]),
      -4.3,
    ];
    this.crew.send(3, s, spotter, { raise: pulse(s, 4.5, 4.9, 6.9, 7.2) }, now, -0.5);
  }

  /** Panels fly out as the shop is trucked on, trolley last. */
  private setShop(s: number, D: number, now: number): void {
    if (s < 4.4) {
      this.actions.group.visible = true;
      const drops = [1.7, 1.4, 1.95].map((go) => ramp(s, go, go + 2.4, heavy) * 9);
      const sway = drops.map((drop, i) => Math.sin(s * 2.1 + i * 1.8) * 0.018 * clamp(drop));
      this.actions.hang(drops, sway);
    }
    const stop = 6.5;
    const listX = (q: number) => lerp(OFF, 0, ramp(q, 3.6, stop, heavy));
    if (s > 3.6) {
      this.list.group.visible = true;
      const x = listX(s);
      this.list.slide(x, -shudder(s, stop, 0.007));
      const edge = (q: number) => listX(q) + this.list.half;
      this.pushOn(0, s, -2.2, 1, edge, stop, D - 1.9, now);
      this.pushOn(1, s, -1.1, 1, edge, stop, D - 1.8, now);

      // The trolley is a separate prop, walked on from the other side.
      const mark = this.list.trolleyX(0);
      const trolley = (q: number) => lerp(-11, mark, ramp(q, 4.6, 6.9));
      this.list.trolley.position.x = trolley(s) - x;
      const z = CENTRE_Z + this.list.trolley.position.z;
      const path: Path = (q) =>
        q < 7.1
          ? [trolley(q) - 0.98, z]
          : [track(q, [[7.1, mark - 0.98], [D - 1.8, -10.6]]), z];
      this.crew.send(2, s, path, { push: 0.45 * (1 - ramp(s, 6.8, 7.1)) }, now, Math.PI / 2);
    }
  }

  /** The shop is struck, the trap opens, and Notey rises out of its own light. */
  private raiseTrap(s: number, now: number): void {
    const listX = (q: number) => -ramp(q, 2.4, 4.8, heavy) * OFF;
    if (s < 4.8) {
      this.list.group.visible = true;
      this.list.trolley.position.x = this.list.trolleyX(1);
      this.list.slide(listX(s), shudder(s, 2.4, 0.004));
      const edge = (q: number) => listX(q) + this.list.half;
      this.pushOff(0, s, -2.2, 1, edge, 0.9, 2.4, now);
      this.pushOff(1, s, -1.1, 1, edge, 1.05, 2.4, now);
    }
    const lift = track(s, [[4, 0], [5.3, -4.1], [5.6, -4.1], [8.7, 0]], heavy);
    this.house.trapLid.position.y = -0.062 + lift;
    this.levels.trap = pulse(s, 4.1, 5.3, 7.8, 9);
    this.levels.back = Math.max(this.levels.back, pulse(s, 5, 6, 7.6, 8.6) * 0.16);
    this.rig.practical.position.set(0, -1, CENTRE_Z + 1.4);
    if (s > 5.45) {
      this.notey.group.visible = true;
      this.notey.group.position.y = lift;
    }
  }

  /** Notey sinks, the sign flies in, and the crew walk down for their own applause. */
  private companyCall(s: number, D: number, now: number): void {
    const lift = track(s, [[1.6, 0], [4.2, -4.1], [4.6, -4.1], [5.9, 0]], heavy);
    this.house.trapLid.position.y = -0.062 + lift;
    this.levels.trap = pulse(s, 1.9, 3, 4.9, 5.9);
    this.rig.practical.position.set(0, -1, CENTRE_Z + 1.4);
    if (s < 4.4) {
      this.notey.group.visible = true;
      this.notey.group.position.y = lift;
    }
    if (s > 4) {
      this.finale.group.visible = true;
      this.finale.sign.position.y = 3.55 + (1 - ramp(s, 4.2, 7.3, heavy)) * 8;
      this.finale.sign.rotation.z = shudder(s, 7.3, 0.012, 6);
    }
    for (let i = 0; i < 4; i += 1) {
      const side = i < 2 ? -1 : 1;
      const mark = (i - 1.5) * 1.15;
      const go = 5 + (i === 0 || i === 3 ? 0.55 : 0);
      const path: Path = (q) => [
        track(q, [[go, side * 10.4], [go + 2.7, mark]]),
        track(q, [[go, -0.9], [go + 2.7, 1.35]]),
      ];
      this.crew.send(i, s, path, {}, now, 0);
    }
    this.levels.blue = Math.max(this.levels.blue * 0.9, 0);
    this.levels.foot = Math.max(this.levels.foot, 0.25 * ramp(s, D - 1, D));
  }

  /* --------------------------------------------------------------------- Camera */

  private point(act: number, u: number, s: number | null, frame: Frame): void {
    const { camera, pointer, now } = frame;
    const shot = SHOTS[act];
    const at = (from: number, to: number, p: number) => lerp(from, to, p);
    const place = (i: 0 | 1 | 2): number => at(shot.from[i], shot.to[i], ramp(u, 0, 1));
    this.seat.set(place(0), place(1), place(2));
    this.aim.set(...shot.aim);
    let step = shot.portraitStep ?? 0;

    if (s !== null) {
      const D = CHANGES[act];
      const next = SHOTS[act + 1];
      const back = ramp(s, 0.2, 3.2);
      const forward = ramp(s, D - 3, D);
      this.seat.lerp(tmp.set(...WIDE), back).lerp(tmp.set(...next.from), forward);
      this.aim.lerp(tmp.set(...WIDE_AIM), back).lerp(tmp.set(...next.aim), forward);
      step = lerp(lerp(step, 0, back), next.portraitStep ?? 0, forward);
    }

    camera.position.set(
      this.seat.x + pointer.x * 0.32,
      this.seat.y - pointer.y * 0.14 + Math.sin(now * 0.4) * 0.012,
      this.seat.z + step * clamp((0.95 - camera.aspect) / 0.35),
    );
    camera.lookAt(this.aim);
  }
}

const tmp = new THREE.Vector3();

import * as THREE from "three";
import {
  box,
  castAll,
  DECK,
  flat,
  glow,
  matte,
  metal,
  rod,
  Screen,
  strike,
  Wagon,
  type Workshop,
} from "./carpentry";
import { CENTRE_Z } from "./house";
import { bulbPoints, clockFace, note, plate } from "./textures";
import { clamp, easeOut, lerp, linear, ramp, seeded, smooth } from "./timing";

const shot = (name: string): string => `./assets/screenshots/${name}.jpg`;
const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/**
 * A set only knows how to act its own part. Where it stands, and what carries
 * it there, is decided by the show.
 */
export abstract class StageSet {
  readonly group = new THREE.Group();
  /** Half-width a stagehand pushes against. */
  half = 3.7;

  constructor() {
    this.group.position.z = CENTRE_Z;
  }

  /** `u` is progress through the act, `power` its practical lamps, `time` real seconds. */
  abstract perform(u: number, power: number, time: number): void;

  /** Moves the set across the stage, turning its castors. */
  slide(x: number, tilt = 0): void {
    this.group.position.x = x;
    this.group.rotation.z = tilt;
  }
}

/* ---------------------------------------------------------------- Ghost light */

/** The single bulb left burning on an empty stage. */
export class GhostLight extends StageSet {
  private bulb = glow("#ffd9a0", 1);
  private wagon: Wagon;

  constructor(shop: Workshop) {
    super();
    this.half = 0.35;
    this.wagon = new Wagon(shop, 0.6, 0.6, "#8a8d94");
    const steel = metal(shop, "#6b6e76");
    this.group.add(this.wagon.group, rod(v(0, DECK, 0), v(0, 1.75, 0), 0.022, steel));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), this.bulb);
    bulb.position.y = 1.86;
    bulb.userData.noShadow = true;
    this.group.add(bulb);
    for (let i = 0; i < 4; i += 1) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.006, 6, 28), steel);
      hoop.position.y = 1.86;
      hoop.rotation.y = (i / 4) * Math.PI;
      hoop.userData.noShadow = true;
      this.group.add(hoop);
    }
    castAll(this.group);
  }

  perform(_u: number, power: number, time: number): void {
    this.bulb.emissiveIntensity = power * (9 + Math.sin(time * 11) * 0.25);
    this.wagon.roll(this.group.position.x);
  }
}

/* ------------------------------------------------------------------------ Fig */

export class FigSet extends StageSet {
  private wagon: Wagon;
  private screen: Screen;
  private cabinets: { rim: THREE.MeshStandardMaterial; leds: THREE.InstancedMesh }[] = [];
  private cables: { curve: THREE.CatmullRomCurve3; pulses: THREE.Mesh[]; skin: THREE.MeshStandardMaterial }[] =
    [];
  private faders: THREE.Mesh[] = [];

  constructor(shop: Workshop) {
    super();
    this.wagon = new Wagon(shop, 7.4, 2.7, "#4f9d94", 1.15);
    this.group.add(this.wagon.group, flat(7, 4.25, matte("#123c40", 0.72), "FIG · SC. II"));
    const batten = matte("#0c2c30", 0.6);
    for (let i = 0; i < 9; i += 1) {
      this.group.add(box(0.05, 4.1, 0.05, batten, -3.2 + i * 0.8, DECK + 2.1, 0.11));
    }

    this.screen = new Screen(shop, {
      url: shot("fig-1"),
      width: 4,
      height: 4 * (762 / 1400),
      project: "fig",
      accent: "#5ee0d0",
    });
    this.screen.group.position.set(0, 2.95, 0.5);
    this.group.add(this.screen.group);
    const steel = metal(shop, "#7b8a8e");
    for (const x of [-1.2, 1.2]) this.group.add(rod(v(x, DECK, 0.42), v(x, 2.1, 0.42), 0.05, steel));

    // The console every service listens to.
    const desk = new THREE.Group();
    desk.add(box(2.9, 0.72, 0.8, matte("#1a2527", 0.5), 0, DECK + 0.36, 0, 0.05));
    const slope = box(2.8, 0.06, 0.78, matte("#22363a", 0.35), 0, DECK + 0.8, 0.03);
    slope.rotation.x = 0.36;
    desk.add(slope);
    for (let i = 0; i < 9; i += 1) {
      const x = -1.16 + i * 0.29;
      const slot = box(0.03, 0.02, 0.52, matte("#050708", 0.6), x, 0.035, 0);
      const knob = box(0.13, 0.08, 0.09, glow("#5ee0d0"), x, 0.07, 0);
      slope.add(slot, knob);
      this.faders.push(knob);
    }
    desk.position.z = 1.7;
    this.group.add(desk);

    const shell = matte("#1b2a2e", 0.42, 0.3);
    const led = new THREE.PlaneGeometry(0.07, 0.035);
    const names = ["Orders", "Billing", "Catalog", "Identity"];
    names.forEach((name, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const high = i > 1;
      const cabinet = new THREE.Group();
      const rim = glow("#5ee0d0");
      cabinet.add(box(1.02, 1.5, 0.78, shell, 0, 0, 0, 0.04), box(1.07, 1.55, 0.06, rim, 0, 0, 0.33, 0.03));
      cabinet.add(box(0.94, 1.42, 0.06, matte("#0c1416", 0.5), 0, 0, 0.4, 0.03));
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.18),
        new THREE.MeshStandardMaterial({ map: plate(name, "#0c2023", "#bfeee7"), roughness: 0.6 }),
      );
      label.position.set(0, 0.54, 0.437);
      cabinet.add(label);
      const leds = new THREE.InstancedMesh(led, new THREE.MeshBasicMaterial(), 40);
      for (let k = 0; k < 40; k += 1) {
        dummy.position.set(-0.35 + (k % 8) * 0.1, 0.28 - Math.floor(k / 8) * 0.19, 0.437);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        leds.setMatrixAt(k, dummy.matrix);
        leds.setColorAt(k, tint.set("#000"));
      }
      leds.userData.noShadow = true;
      cabinet.add(leds);
      cabinet.position.set(side * 2.85, DECK + 0.78 + (high ? 1.62 : 0), 0.72);
      cabinet.rotation.y = -side * 0.16;
      this.group.add(cabinet);
      this.cabinets.push({ rim, leds });

      const end = cabinet.position.clone().add(v(-side * 0.45, high ? -0.2 : 0.1, 0.42));
      const curve = new THREE.CatmullRomCurve3([
        v(side * 1.2, DECK + 0.62, 1.95),
        v(side * 1.75, DECK + (high ? 0.55 : 0.2), 2.1),
        v(side * 2.05, high ? 1.7 : 0.62, 1.7),
        end,
      ]);
      const skin = glow("#2b9d90");
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.028, 8), skin));
      const pulses = [0, 1, 2].map(() => {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), glow("#7ff5e4", 3));
        bead.userData.noShadow = true;
        this.group.add(bead);
        return bead;
      });
      this.cables.push({ curve, pulses, skin });
    });
    castAll(this.group);
  }

  perform(u: number, power: number, time: number): void {
    this.wagon.roll(this.group.position.x);
    this.screen.power(strike(power));
    this.faders.forEach((knob, i) => {
      const goal = Math.sin(i * 1.9 + 0.6) * 0.2;
      const p = ramp(u, 0.05 + i * 0.05, 0.35 + i * 0.05);
      knob.position.z = lerp(0.22, goal, p) + Math.sin(time * 0.7 + i) * 0.012 * p;
      (knob.material as THREE.MeshStandardMaterial).emissiveIntensity = power * (0.25 + p * 1);
    });
    this.cabinets.forEach(({ rim, leds }, i) => {
      const on = ramp(u, 0.12 + i * 0.13, 0.22 + i * 0.13) * power;
      rim.emissiveIntensity = strike(on) * 0.95 + power * 0.05;
      for (let k = 0; k < leds.count; k += 1) {
        const busy = Math.sin(time * (1.5 + (k % 7)) + k * 2.3 + i) > -0.2 ? 1 : 0.15;
        const live = (0.1 + on * 2.4) * busy * power;
        leds.setColorAt(k, tint.set(k % 9 === 4 ? "#ffb45e" : "#4fe3cf").multiplyScalar(live));
      }
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
      const { curve, pulses, skin } = this.cables[i];
      skin.emissiveIntensity = on * 0.8;
      pulses.forEach((bead, k) => {
        bead.visible = on > 0.1;
        bead.position.copy(curve.getPoint((time * 0.42 + k / 3 + i * 0.13) % 1));
      });
    });
  }
}

/* ------------------------------------------------------------------ TimeTrove */

function gearGeometry(radius: number, teeth: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : radius * 0.88;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, radius * 0.19, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 1,
  });
  return geometry;
}

export class TimeTroveSet extends StageSet {
  private wagon: Wagon;
  private screen: Screen;
  private hour = new THREE.Group();
  private minute = new THREE.Group();
  private second = new THREE.Group();
  private gears: { mesh: THREE.Mesh; ratio: number }[] = [];
  private halo = glow("#ffb45e");
  private entries: { mesh: THREE.Mesh; at: number; width: number }[] = [];

  constructor(shop: Workshop) {
    super();
    this.wagon = new Wagon(shop, 7.4, 2.7, "#c58b3a", 1.15);
    this.group.add(this.wagon.group, flat(7, 4.25, matte("#4a2a16", 0.74), "TIMETROVE · SC. III"));
    const slat = matte("#5e3820", 0.6);
    for (let i = 0; i < 24; i += 1) {
      this.group.add(box(0.16, 4.1, 0.04, slat, -3.34 + i * 0.29, DECK + 2.1, 0.11));
    }

    const brass = metal(shop, "#c8923f", 0.3);
    const clock = new THREE.Group();
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(1.3, 72),
      new THREE.MeshStandardMaterial({ map: clockFace(), color: "#8f8069", roughness: 0.75 }),
    );
    clock.add(face, new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.11, 14, 90), brass));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.025, 8, 90), this.halo);
    halo.userData.noShadow = true;
    clock.add(halo);
    const ink = matte("#1b0f08", 0.4);
    this.hour.add(box(0.11, 0.78, 0.03, ink, 0, 0.32, 0.05));
    this.minute.add(box(0.07, 1.16, 0.03, ink, 0, 0.48, 0.09));
    this.second.add(box(0.025, 1.3, 0.02, matte("#b3231d", 0.4), 0, 0.45, 0.13));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 20), brass);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.08;
    clock.add(this.hour, this.minute, this.second, cap);
    clock.position.set(-1.98, 2.85, 0.66);
    this.group.add(clock);

    for (const [x, y, z, r, teeth, ratio] of [
      [-3.05, 1.1, 0.4, 0.62, 18, 1],
      [-2.0, 0.92, 0.44, 0.44, 13, -1.38],
      [-1.24, 1.16, 0.4, 0.36, 11, 1.64],
      [-0.5, 0.95, 0.44, 0.42, 12, -1.5],
      [-3.1, 4.05, 0.3, 0.4, 12, -1.2],
    ]) {
      const gear = new THREE.Mesh(gearGeometry(r, teeth, 0.09), brass);
      gear.position.set(x, y, z);
      this.group.add(gear);
      this.gears.push({ mesh: gear, ratio });
    }

    const width = 3.5;
    this.screen = new Screen(shop, {
      url: shot("timetrove-2"),
      width,
      height: width * (956 / 1400),
      project: "timetrove",
      accent: "#e0a04a",
    });
    this.screen.group.position.set(1.6, 2.86, 0.6);
    this.screen.group.rotation.y = -0.08;
    this.group.add(this.screen.group);
    for (const x of [0.5, 2.7]) this.group.add(rod(v(x, DECK, 0.5), v(x, 2, 0.5), 0.05, brass));

    // The week laid out as coloured blocks that fill along a rail.
    const rail = box(6.6, 0.1, 0.5, matte("#2b1a10", 0.5), 0, DECK + 0.1, 1.95);
    this.group.add(rail);
    const palette = ["#7ea64b", "#d8653c", "#7f61e8", "#58b9ae", "#8b3f68", "#417fa3"];
    const widths = [0.42, 0.7, 1.15, 0.34, 0.62, 0.95, 0.4, 0.78, 0.6];
    let x = -3.2;
    widths.forEach((w, i) => {
      const material = matte(palette[i % palette.length], 0.45);
      material.emissive.set(palette[i % palette.length]);
      const mesh = box(w - 0.04, 0.46, 0.38, material, x + w / 2, DECK + 0.38, 1.95, 0.05);
      this.group.add(mesh);
      this.entries.push({ mesh, at: i / widths.length, width: w });
      x += w;
    });
    castAll(this.group);
  }

  perform(u: number, power: number, time: number): void {
    this.wagon.roll(this.group.position.x);
    this.screen.power(strike(power));
    this.halo.emissiveIntensity = power * 1.5;
    // An escapement: hold, then tick.
    const beat = Math.floor(time) + smooth(clamp((time % 1) * 6));
    const wound = u * 9 + beat / 60;
    this.minute.rotation.z = -wound * Math.PI * 2 * 0.34 - 0.9;
    this.hour.rotation.z = this.minute.rotation.z / 12 - 5.2;
    this.second.rotation.z = (-beat / 60) * Math.PI * 2;
    for (const gear of this.gears) gear.mesh.rotation.z = (u * 5 + beat * 0.09) * gear.ratio;
    for (const { mesh, at } of this.entries) {
      const p = ramp(u, 0.04 + at * 0.7, 0.16 + at * 0.7, easeOut);
      mesh.scale.setScalar(Math.max(0.001, p));
      (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = power * p * 0.35;
    }
  }
}

/* ------------------------------------------------------------------- GitDelta */

const SEAM = 0.598;
const DIFF_W = 6.5;
const DIFF_H = DIFF_W * (793 / 1400);
/** Stage position where the two halves meet. */
export const SEAM_X = -DIFF_W / 2 + DIFF_W * SEAM;

export class GitDeltaSet extends StageSet {
  readonly left = new THREE.Group();
  readonly right = new THREE.Group();
  private wagons: Wagon[] = [];
  private screens: Screen[] = [];
  private rose = glow("#ff6f98");
  private mint = glow("#4fe0a4");
  private seam = glow("#fff1d6");
  private commits: { mesh: THREE.Mesh; at: number }[] = [];

  constructor(shop: Workshop) {
    super();
    const build = (
      side: THREE.Group,
      x0: number,
      x1: number,
      crop: [number, number],
      wall: string,
      neon: THREE.MeshStandardMaterial,
      dir: -1 | 1,
    ) => {
      const width = x1 - x0;
      const mid = (x0 + x1) / 2;
      const outer = dir === -1 ? x0 - 0.35 : x1 + 0.35;
      const inner = SEAM_X;
      const span = Math.abs(outer - inner);
      const centre = (outer + inner) / 2;
      const wagon = new Wagon(shop, span, 2.5, dir === -1 ? "#a35a70" : "#4c9577", 1.05);
      wagon.group.position.x = centre;
      side.add(wagon.group);
      this.wagons.push(wagon);
      const backing = flat(span, 4.4, matte(wall, 0.7), dir === -1 ? "DELTA · L" : "DELTA · R");
      backing.position.x = centre;
      side.add(backing);
      const screen = new Screen(shop, {
        url: shot("gitdelta-2"),
        width,
        height: DIFF_H,
        project: "gitdelta",
        accent: dir === -1 ? "#ff6f98" : "#4fe0a4",
        crop,
        frame: 0.015,
      });
      screen.group.position.set(mid, 2.68, 0.45);
      this.screens.push(screen);
      side.add(screen.group);
      side.add(box(0.07, 4.2, 0.07, neon, outer - dir * 0.12, DECK + 2.15, 0.4, 0.03));

      // Each wagon carries half of the delta.
      const apex = v(inner, 5.62, 0.35);
      const foot = v(inner + dir * 0.52, 4.86, 0.35);
      side.add(rod(apex, foot, 0.04, neon), rod(foot, v(inner, 4.86, 0.35), 0.04, neon));

      // A branch of commits runs along the deck to the merge.
      const points = [
        v(outer - dir * 0.35, 0.72, 1.75),
        v(lerp(outer, inner, 0.35), dir === -1 ? 0.95 : 0.55, 1.85),
        v(lerp(outer, inner, 0.7), dir === -1 ? 0.95 : 0.55, 1.85),
        v(inner, 0.75, 1.8),
      ];
      const curve = new THREE.CatmullRomCurve3(points);
      side.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 50, 0.03, 8), neon));
      for (let i = 0; i < 4; i += 1) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 20, 16),
          glow(dir === -1 ? "#ff6f98" : "#4fe0a4"),
        );
        orb.position.copy(curve.getPoint(0.04 + i * 0.25));
        side.add(orb);
        this.commits.push({ mesh: orb, at: 0.08 + i * 0.16 });
        side.add(rod(v(orb.position.x, DECK, orb.position.z), orb.position, 0.012, metal(shop, "#777a80")));
      }
    };
    build(this.left, -DIFF_W / 2, SEAM_X, [0, SEAM], "#3f1b28", this.rose, -1);
    build(this.right, SEAM_X, DIFF_W / 2, [SEAM, 1], "#143a2c", this.mint, 1);

    const merge = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), this.seam);
    merge.position.set(SEAM_X, 0.75, 1.82);
    this.left.add(merge);
    this.group.add(this.left, this.right);
    castAll(this.group);
  }

  /** `gap` is how far each half sits from the seam. */
  part(gap: number, tilt = 0): void {
    this.left.position.x = -gap;
    this.right.position.x = gap;
    this.left.rotation.z = tilt;
    this.right.rotation.z = -tilt;
  }

  /** Outer edges for the crew to push on. */
  edge(side: -1 | 1, gap: number): number {
    return side === -1 ? -DIFF_W / 2 - 0.35 - gap : DIFF_W / 2 + 0.35 + gap;
  }

  perform(u: number, power: number, time: number): void {
    this.wagons[0].roll(this.left.position.x);
    this.wagons[1].roll(this.right.position.x);
    const joined = 1 - clamp(Math.abs(this.left.position.x) * 4);
    for (const screen of this.screens) screen.power(strike(power));
    this.rose.emissiveIntensity = power * 1.35 + 0.15;
    this.mint.emissiveIntensity = power * 1.1 + 0.15;
    const heart = 0.7 + 0.3 * Math.sin(time * 2.6);
    this.seam.emissiveIntensity = joined * (0.6 + ramp(u, 0.6, 0.78) * 2.4 * heart) * (0.3 + power);
    for (const { mesh, at } of this.commits) {
      const p = ramp(u, at, at + 0.08);
      (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = power * (0.2 + p * 1.2);
      mesh.scale.setScalar(1 + p * 0.25);
    }
  }
}

/* ----------------------------------------------------------- Actions Insights */

export class ActionsSet extends StageSet {
  readonly pieces: THREE.Group[] = [];
  private screens: Screen[] = [];
  private lamps: THREE.InstancedMesh;
  private lampCount = 63;
  private verdict = glow("#58e08a");

  constructor(shop: Workshop) {
    super();
    const steel = metal(shop, "#8a8f9c");
    const fly = (x: number, y: number, z: number, width: number, height: number): THREE.Group => {
      const piece = new THREE.Group();
      piece.position.set(x, y, z);
      const top = height / 2 + 0.55;
      piece.add(rod(v(-width / 2 - 0.35, top, 0), v(width / 2 + 0.35, top, 0), 0.035, steel));
      for (const side of [-1, 1]) {
        const cx = side * (width / 2 - 0.12);
        piece.add(rod(v(cx, height / 2, 0), v(cx, top, 0), 0.012, steel));
        piece.add(rod(v(cx * 0.9, top, 0), v(cx * 0.9, top + 11, 0), 0.009, steel));
      }
      this.group.add(piece);
      this.pieces.push(piece);
      return piece;
    };

    const main = 4.3;
    const mainH = main * (762 / 1400);
    const centre = new Screen(shop, {
      url: shot("actions-2"),
      width: main,
      height: mainH,
      project: "actions-insights",
      accent: "#7aa2ff",
    });
    fly(0, 2.95, 0.7, main, mainH).add(centre.group);

    const tall = 1.72;
    const tallH = tall * (1400 / 1004);
    const comment = new Screen(shop, {
      url: shot("actions-1"),
      width: tall,
      height: tallH,
      project: "actions-insights",
      accent: "#7aa2ff",
    });
    const wing = fly(-3.28, 2.75, 1.35, tall, tallH);
    comment.group.rotation.y = 0.3;
    wing.add(comment.group);
    this.screens.push(centre, comment);

    // The run itself: one lamp per test.
    const board = fly(3.28, 2.75, 1.35, 1.8, 2.4);
    const panel = new THREE.Group();
    panel.add(box(1.86, 2.46, 0.14, matte("#131a2b", 0.45), 0, 0, 0, 0.06));
    panel.add(box(1.92, 2.52, 0.05, glow("#3f62c9", 0.5), 0, 0, -0.04, 0.06));
    this.lamps = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.075, 16, 12),
      new THREE.MeshBasicMaterial(),
      this.lampCount,
    );
    for (let i = 0; i < this.lampCount; i += 1) {
      dummy.position.set(-0.72 + (i % 7) * 0.24, 0.98 - Math.floor(i / 7) * 0.21, 0.09);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 0.6);
      dummy.updateMatrix();
      this.lamps.setMatrixAt(i, dummy.matrix);
      this.lamps.setColorAt(i, tint.set("#000"));
    }
    this.lamps.userData.noShadow = true;
    panel.add(this.lamps, box(1.5, 0.12, 0.05, this.verdict, 0, -1.03, 0.08));
    panel.rotation.y = -0.3;
    board.add(panel);
    castAll(this.group);
  }

  /** Lowers each piece on its own line set. `drop` is metres above its mark. */
  hang(drops: number[], sway: number[]): void {
    const marks = [2.95, 2.75, 2.75];
    this.pieces.forEach((piece, i) => {
      piece.position.y = marks[i] + drops[i];
      piece.rotation.z = sway[i];
      piece.rotation.x = sway[i] * 0.7;
    });
  }

  perform(u: number, power: number, time: number): void {
    for (const screen of this.screens) screen.power(strike(power));
    const run = ramp(u, 0.05, 0.6, linear) * this.lampCount;
    const fixed = ramp(u, 0.74, 0.8);
    for (let i = 0; i < this.lampCount; i += 1) {
      const lit = clamp(run - i);
      const failing = i === 38;
      if (failing) {
        const blink = 0.6 + 0.4 * Math.sin(time * 6) * (1 - fixed);
        tint.set("#ff3b3b").lerp(new THREE.Color("#3ddc7b"), fixed).multiplyScalar(lit * 1.7 * blink);
      } else {
        tint.set("#3ddc7b").multiplyScalar(lit * 1.05);
      }
      if (lit < 1) tint.add(new THREE.Color("#1c2740").multiplyScalar(1 - lit));
      this.lamps.setColorAt(i, tint.multiplyScalar(0.12 + power * 0.88));
    }
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    this.verdict.emissive.set("#ff4b4b").lerp(new THREE.Color("#3ddc7b"), fixed);
    this.verdict.emissiveIntensity = ramp(u, 0.6, 0.66) * 1.3 * power;
    if (power > 0.98) {
      this.pieces.forEach((piece, i) => {
        piece.rotation.z += Math.sin(time * 0.9 + i * 2) * 0.0035;
      });
    }
  }
}

/* ------------------------------------------------------------------ ListPilot */

export class ListPilotSet extends StageSet {
  readonly trolley = new THREE.Group();
  private wagon: Wagon;
  private phones: Screen[] = [];
  private strips = glow("#ffcf9a");
  private casters: THREE.Mesh[] = [];
  private picks: { mesh: THREE.Mesh; from: THREE.Vector3; at: number; slot: THREE.Vector3 }[] = [];

  constructor(shop: Workshop) {
    super();
    this.half = 3.85;
    this.wagon = new Wagon(shop, 7.7, 2.3, "#c96f3d", 0.95);
    this.group.add(this.wagon.group);
    const rand = seeded(2024);
    const timber = matte("#6b4128", 0.62);
    const palette = ["#d9583b", "#e6a640", "#6fae6a", "#4d8fb8", "#f1e3c4", "#b5486b", "#e8803f"];
    const boxes: { x: number; y: number; z: number; w: number; h: number; color: string }[] = [];
    const tins: typeof boxes = [];
    for (const side of [-1, 1]) {
      const cx = side * 2.55;
      this.group.add(box(2.4, 4, 0.08, matte("#3c2114", 0.75), cx, DECK + 2, 0.06));
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4), matte("#8f8067", 0.95));
      back.rotation.y = Math.PI;
      back.position.set(cx, DECK + 2, 0);
      this.group.add(back);
      for (const e of [-1, 1]) this.group.add(box(0.08, 4, 0.72, timber, cx + e * 1.2, DECK + 2, 0.4));
      for (let row = 0; row < 5; row += 1) {
        const y = DECK + 0.16 + row * 0.84;
        this.group.add(box(2.36, 0.06, 0.74, timber, cx, y, 0.42));
        const strip = box(2.3, 0.022, 0.03, this.strips, cx, y - 0.045, 0.77, 0.008);
        strip.userData.noShadow = true;
        if (row > 0) this.group.add(strip);
        if (row === 4) continue;
        let x = cx - 1.08;
        while (x < cx + 0.98) {
          const w = 0.15 + rand() * 0.16;
          const h = 0.26 + rand() * 0.34;
          const item = {
            x: x + w / 2,
            y: y + 0.03 + h / 2,
            z: 0.46 + rand() * 0.08,
            w,
            h,
            color: palette[Math.floor(rand() * palette.length)],
          };
          (rand() > 0.42 ? boxes : tins).push(item);
          x += w + 0.035;
        }
      }
    }
    const stock = (items: typeof boxes, geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.InstancedMesh(geometry, matte("#ffffff", 0.5), items.length);
      items.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, (rand() - 0.5) * 0.14, 0);
        dummy.scale.set(item.w, item.h, item.w * 1.1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, tint.set(item.color));
      });
      this.group.add(mesh);
    };
    stock(boxes, new THREE.BoxGeometry(1, 1, 1));
    stock(tins, new THREE.CylinderGeometry(0.5, 0.5, 1, 18));

    // Two phones as the aisle's end displays.
    ["listpilot-1", "listpilot-2"].forEach((name, i) => {
      const width = 1.3;
      const phone = new Screen(shop, {
        url: shot(name),
        width,
        height: width * (1400 / 628),
        project: "listpilot",
        accent: "#ff9a63",
        frame: 0.06,
      });
      const side = i === 0 ? -1 : 1;
      phone.group.position.set(side * 0.68, DECK + 2.05 + (i === 0 ? 0.1 : -0.02), i === 0 ? 0.9 : 0.72);
      phone.group.rotation.y = -side * 0.1;
      this.group.add(phone.group);
      this.group.add(
        rod(v(side * 0.68, DECK, 0.7), v(side * 0.68, DECK + 0.7, 0.7), 0.05, metal(shop, "#8d8f96")),
      );
      this.phones.push(phone);
    });

    this.buildTrolley(shop);
    this.group.add(this.trolley);

    [
      ["#6fae6a", -3.05, 1.35],
      ["#d9583b", -2.1, 2.2],
      ["#e6a640", 1.75, 2.2],
      ["#4d8fb8", 2.6, 1.35],
      ["#f1e3c4", 3.2, 3.05],
    ].forEach(([color, x, y], i) => {
      const mesh = box(0.24, 0.3, 0.2, matte(String(color), 0.45), 0, 0, 0, 0.03);
      this.group.add(mesh);
      this.picks.push({
        mesh,
        from: v(Number(x), Number(y), 0.72),
        at: 0.12 + i * 0.16,
        slot: v(-0.2 + (i % 3) * 0.2, 0.66 + Math.floor(i / 3) * 0.22, (i % 2) * 0.16 - 0.08),
      });
    });
    castAll(this.group);
  }

  private buildTrolley(shop: Workshop): void {
    const chrome = metal(shop, "#8f939c", 0.3);
    const wire = (a: THREE.Vector3, b: THREE.Vector3, r = 0.009) => this.trolley.add(rod(a, b, r, chrome));
    const x0 = -0.46;
    const x1 = 0.5;
    const zs = 0.28;
    const lo = 0.55;
    const hi = 1.02;
    for (let i = 0; i <= 9; i += 1) {
      const x = lerp(x0, x1, i / 9);
      for (const z of [-zs, zs]) wire(v(x * 0.9, lo, z * 0.86), v(x, hi, z));
      wire(v(x * 0.9, lo, -zs * 0.86), v(x * 0.9, lo, zs * 0.86));
    }
    for (const y of [lo, (lo + hi) / 2, hi]) {
      const k = lerp(0.9, 1, (y - lo) / (hi - lo));
      const r = y === hi ? 0.018 : 0.009;
      for (const z of [-zs, zs]) wire(v(x0 * k, y, z * k), v(x1 * k, y, z * k), r);
      for (const x of [x0, x1]) wire(v(x * k, y, -zs * k), v(x * k, y, zs * k), r);
    }
    for (const z of [-0.22, 0.22]) {
      wire(v(x0, hi, z), v(x0 - 0.16, 1.14, z), 0.016);
      wire(v(-0.38, lo, z), v(-0.44, 0.16, z), 0.016);
      wire(v(-0.44, 0.16, z), v(0.46, 0.16, z), 0.016);
    }
    this.trolley.add(rod(v(x0 - 0.16, 1.14, -0.27), v(x0 - 0.16, 1.14, 0.27), 0.028, matte("#d9583b", 0.4)));
    for (const x of [-0.42, 0.44]) {
      for (const z of [-0.23, 0.23]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), matte("#17171a"));
        wheel.geometry.rotateX(Math.PI / 2);
        wheel.position.set(x, 0.07, z);
        this.casters.push(wheel);
        this.trolley.add(wheel);
      }
    }
    this.trolley.position.z = 2.72;
  }

  trolleyX(u: number): number {
    return lerp(-3.3, 3.2, ramp(u, 0.06, 0.92));
  }

  perform(u: number, power: number, time: number): void {
    this.wagon.roll(this.group.position.x);
    for (const phone of this.phones) phone.power(strike(power));
    this.strips.emissiveIntensity = power * 1.1;
    for (const wheel of this.casters) wheel.rotation.z = -(this.trolley.position.x + this.group.position.x) / 0.07;
    for (const { mesh, from, at, slot } of this.picks) {
      const p = ramp(u, at, at + 0.11);
      const goal = dummy.position.copy(this.trolley.position).add(slot);
      mesh.position.lerpVectors(from, goal, p);
      mesh.position.y += Math.sin(p * Math.PI) * 0.75;
      mesh.rotation.set(p * 3.1, p * 1.7 + (p === 0 ? Math.sin(time * 2 + at * 40) * 0.05 : 0), 0);
    }
  }
}

/* ---------------------------------------------------------------------- Notey */

export class NoteySet extends StageSet {
  private screen: Screen;
  private lamp = glow("#ffc983");
  private notes: { mesh: THREE.Group; x: number; y: number; z: number; phase: number }[] = [];
  private threads: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private links = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [1, 4],
  ];

  constructor(shop: Workshop) {
    super();
    const oak = matte("#7a4d2b", 0.5);
    const brass = metal(shop, "#c8923f", 0.3);
    const width = 3.35;
    const height = width * (1088 / 1400);
    this.screen = new Screen(shop, {
      url: shot("notey-1"),
      width,
      height,
      project: "notey",
      accent: "#e8c99a",
      frame: 0.1,
    });
    this.screen.group.position.set(-0.35, 2.12, -0.55);
    this.group.add(this.screen.group);
    for (const x of [-1.6, 0.9]) this.group.add(rod(v(x, 0, -0.6), v(x, 0.8, -0.6), 0.05, brass));

    // A writing desk with a banker's lamp.
    const desk = new THREE.Group();
    desk.add(box(1.5, 0.07, 0.8, oak, 0, 0.8, 0));
    for (const x of [-0.66, 0.66]) for (const z of [-0.32, 0.32]) desk.add(box(0.07, 0.78, 0.07, oak, x, 0.39, z));
    desk.add(box(0.5, 0.03, 0.36, matte("#f4e7cb", 0.9), -0.3, 0.85, 0.08));
    desk.add(box(0.46, 0.09, 0.34, matte("#8e1424", 0.7), -0.28, 0.9, 0.08));
    desk.add(rod(v(0.4, 0.83, -0.1), v(0.4, 1.32, -0.1), 0.022, brass));
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.46, 20, 1, false, 0, Math.PI),
      this.lamp,
    );
    shade.rotation.z = Math.PI / 2;
    shade.rotation.y = Math.PI / 2 - 0.2;
    shade.position.set(0.4, 1.33, -0.05);
    desk.add(shade);
    const quill = rod(v(-0.05, 0.85, 0.22), v(0.12, 1.24, 0.1), 0.012, matte("#f6efe0", 0.8));
    desk.add(quill);
    desk.position.set(1.72, 0, 0.75);
    desk.rotation.y = -0.22;
    this.group.add(desk);
    const stool = box(0.5, 0.5, 0.42, oak, -1.95, 0.25, 0.75);
    this.group.add(stool);
    for (let i = 0; i < 6; i += 1) {
      const book = box(
        0.44 - i * 0.02,
        0.09,
        0.32,
        matte(["#5b1621", "#25485a", "#7b6a3a", "#3f2a55", "#2f5140", "#a0622a"][i], 0.7),
        -1.95,
        0.55 + i * 0.092,
        0.75,
      );
      book.rotation.y = Math.sin(i * 2.3) * 0.3;
      this.group.add(book);
    }

    // Captured thoughts, flown in on thread.
    const words: [string, string[]][] = [
      ["/topic", ["A thought, before", "it is tidy"]],
      ["/meeting", ["Decisions, names,", "the next step"]],
      ["/task", ["Finds its way", "to the panel"]],
      ["[[vault]]", ["Linked, tagged", "and filed"]],
      ["/project", ["Where it belongs"]],
      ["/snip", ["Text read from", "the screen"]],
    ];
    const marks: [number, number, number][] = [
      [-3.5, 2.5, 0.5],
      [-2.75, 4.25, 0],
      [-0.6, 4.55, 0.2],
      [1.55, 4.3, 0],
      [2.55, 3.05, 0.2],
      [3.75, 2.2, 0.4],
    ];
    words.forEach(([command, body], i) => {
      const sheet = new THREE.Group();
      const map = note(command, body);
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.78),
        new THREE.MeshStandardMaterial({
          map,
          emissiveMap: map,
          emissive: "#ffffff",
          emissiveIntensity: 0.12,
          roughness: 0.9,
          side: THREE.DoubleSide,
        }),
      );
      const string = rod(v(0, 0.38, 0), v(0, 9, 0), 0.004, matte("#cfc3ac"));
      string.userData.noShadow = true;
      sheet.add(paper, string);
      this.group.add(sheet);
      const [x, y, z] = marks[i];
      this.notes.push({ mesh: sheet, x, y, z, phase: i * 1.7 });
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(this.links.length * 6), 3),
    );
    this.threads = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: "#ffd08a", transparent: true, opacity: 0 }),
    );
    this.threads.frustumCulled = false;
    this.group.add(this.threads);
    castAll(this.group);
  }

  perform(u: number, power: number, time: number): void {
    this.screen.power(strike(power));
    this.lamp.emissiveIntensity = 0.4 + power * 1.8;
    const lift = this.group.position.y;
    this.notes.forEach(({ mesh, x, y, z, phase }, i) => {
      const drop = 1 - ramp(u, 0.04 + i * 0.07, 0.3 + i * 0.07, easeOut);
      // Notes hang from the grid, so the lift must not carry them.
      mesh.position.set(x, y + drop * 6 - lift + (power < 0.02 ? 8 : 0), z);
      mesh.rotation.y = Math.sin(time * 0.5 + phase) * 0.22 + drop * 2.4;
      mesh.rotation.z = Math.sin(time * 0.7 + phase) * 0.02;
    });
    const joined = ramp(u, 0.62, 0.82);
    this.threads.material.opacity = joined * 0.9 * power;
    const position = this.threads.geometry.attributes.position as THREE.BufferAttribute;
    this.links.forEach(([a, b], i) => {
      const from = this.notes[a].mesh.position;
      const to = this.notes[b].mesh.position;
      const p = ramp(u, 0.6 + i * 0.03, 0.72 + i * 0.03);
      position.setXYZ(i * 2, from.x, from.y - 0.3, from.z + 0.02);
      position.setXYZ(
        i * 2 + 1,
        lerp(from.x, to.x, p),
        lerp(from.y, to.y, p) - 0.3,
        lerp(from.z, to.z, p) + 0.02,
      );
    });
    position.needsUpdate = true;
  }
}

/* --------------------------------------------------------------------- Finale */

export class FinaleSet extends StageSet {
  readonly sign = new THREE.Group();
  private bulbs: THREE.InstancedMesh;
  private phases: number[] = [];
  private confetti: THREE.InstancedMesh;
  private flakes: { x: number; z: number; speed: number; phase: number }[] = [];

  constructor(shop: Workshop) {
    super();
    const steel = metal(shop, "#8a7650");
    const lines = ["THANK", "YOU"];
    const spots: THREE.Vector3[] = [];
    lines.forEach((line, row) => {
      for (const p of bulbPoints(line, 15)) {
        spots.push(v(p.x * 1.75, p.y * 1.75 + (row === 0 ? 0.82 : -0.82), 0.1));
      }
    });
    this.bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.043, 10, 8),
      new THREE.MeshBasicMaterial(),
      spots.length,
    );
    spots.forEach((spot, i) => {
      dummy.position.copy(spot);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.bulbs.setMatrixAt(i, dummy.matrix);
      this.bulbs.setColorAt(i, tint.set("#000"));
      this.phases.push(spot.x * 0.9 - spot.y * 0.5);
    });
    this.sign.add(this.bulbs);
    for (const y of [1.85, 0, -1.75]) {
      this.sign.add(rod(v(-3.2, y, 0), v(3.2, y, 0), 0.03, steel));
    }
    for (const x of [-3.2, 3.2]) this.sign.add(rod(v(x, -1.75, 0), v(x, 1.85, 0), 0.03, steel));
    for (const x of [-2.6, 2.6]) this.sign.add(rod(v(x, 1.85, 0), v(x, 12, 0), 0.01, steel));
    this.sign.position.set(0, 3.55, -0.6);
    this.group.add(this.sign);

    const rand = seeded(5);
    const count = 320;
    this.confetti = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.07, 0.11),
      new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }),
      count,
    );
    const palette = ["#f0cf86", "#c8923f", "#e8455a", "#5ee0d0", "#7aa2ff", "#f6efe0"];
    for (let i = 0; i < count; i += 1) {
      this.flakes.push({
        x: (rand() - 0.5) * 11,
        z: rand() * 5.2 - 1.6,
        speed: 0.55 + rand() * 0.55,
        phase: rand() * 20,
      });
      this.confetti.setColorAt(i, tint.set(palette[i % palette.length]));
    }
    this.confetti.frustumCulled = false;
    this.group.add(this.confetti);
    castAll(this.sign);
  }

  perform(u: number, power: number, time: number): void {
    this.phases.forEach((phase, i) => {
      const lit = ramp(power, 0.1 + (phase + 3) * 0.1, 0.25 + (phase + 3) * 0.1);
      const chase = 0.72 + 0.28 * Math.sin(phase * 4 - time * 5);
      this.bulbs.setColorAt(i, tint.set("#ffc163").multiplyScalar(0.05 + lit * chase * 2.3));
    });
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;

    this.confetti.visible = power > 0.9 && u > 0.02;
    if (!this.confetti.visible) return;
    const amount = ramp(u, 0.02, 0.12);
    this.flakes.forEach((flake, i) => {
      const fall = (time * flake.speed + flake.phase) % 9;
      dummy.position.set(
        flake.x + Math.sin(time * 1.3 + flake.phase) * 0.3,
        8.4 - fall,
        flake.z + Math.cos(time * 1.1 + flake.phase) * 0.2,
      );
      dummy.rotation.set(time * 2.1 + flake.phase, time * 1.7 + flake.phase * 2, flake.phase);
      dummy.scale.setScalar(i / this.flakes.length < amount && fall < 8.4 ? 1 : 0);
      dummy.updateMatrix();
      this.confetti.setMatrixAt(i, dummy.matrix);
    });
    this.confetti.instanceMatrix.needsUpdate = true;
  }
}

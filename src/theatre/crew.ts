import * as THREE from "three";
import { clamp, lerp } from "./timing";

export interface Pose {
  /** 0..1 leaning into a heavy wagon. */
  push?: number;
  /** 0..1 one arm up, guiding a flown piece in. */
  raise?: number;
  /** 0..1 deep bow. */
  bow?: number;
}

/** A stagehand in show blacks. */
class Hand {
  readonly root = new THREE.Group();
  private torso = new THREE.Group();
  private legs: { hip: THREE.Group; knee: THREE.Group }[] = [];
  private arms: { shoulder: THREE.Group; elbow: THREE.Group }[] = [];

  constructor(skin: string, build: number) {
    const blacks = new THREE.MeshStandardMaterial({ color: "#15151b", roughness: 0.78 });
    const boots = new THREE.MeshStandardMaterial({ color: "#0a0a0c", roughness: 0.5 });
    const flesh = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });

    const limb = (radius: number, length: number, material: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 14), material);
      mesh.position.y = -length / 2;
      return mesh;
    };

    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.085, 0.92, 0);
      hip.add(limb(0.078, 0.42, blacks));
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      knee.add(limb(0.056, 0.4, blacks));
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.15, 6, 10).rotateX(Math.PI / 2), boots);
      boot.position.set(0, -0.44, 0.06);
      knee.add(boot);
      hip.add(knee);
      this.root.add(hip);
      this.legs.push({ hip, knee });

      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.19, 0.5, 0);
      shoulder.add(limb(0.05, 0.28, blacks));
      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      elbow.add(limb(0.038, 0.24, blacks));
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10).scale(0.8, 1.3, 1), flesh);
      hand.position.y = -0.31;
      elbow.add(hand);
      shoulder.add(elbow);
      this.torso.add(shoulder);
      this.arms.push({ shoulder, elbow });
    }

    // Turned on a lathe: hips, waist, ribs, shoulders, neck.
    const profile = [
      [0, -0.09],
      [0.115, -0.07],
      [0.142, 0.02],
      [0.122, 0.16],
      [0.148, 0.34],
      [0.158, 0.44],
      [0.13, 0.53],
      [0.055, 0.575],
      [0.048, 0.6],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const trunk = new THREE.Mesh(
      new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 28),
      blacks,
    );
    trunk.scale.set(1.24, 1, 0.8);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.13, 14), flesh);
    neck.position.y = 0.625;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), flesh);
    head.scale.set(0.84, 1.18, 0.98);
    head.position.y = 0.765;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
      boots,
    );
    hair.scale.set(0.88, 1.16, 1.02);
    hair.rotation.x = -0.6;
    hair.position.y = 0.778;
    const headset = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.009, 6, 24, Math.PI), boots);
    headset.scale.y = 1.2;
    headset.position.y = 0.77;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 14), boots);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(-0.092, 0.76, 0);
    this.torso.add(trunk, neck, head, hair, headset, cup);
    this.torso.position.y = 0.94;
    this.root.add(this.torso);
    this.root.scale.setScalar(build);
    this.root.traverse((child) => {
      child.castShadow = true;
    });
  }

  pose(x: number, z: number, facing: number, stride: number, walk: number, pose: Pose, time: number): void {
    const push = pose.push ?? 0;
    const raise = pose.raise ?? 0;
    const bow = pose.bow ?? 0;
    this.root.position.set(x, Math.abs(Math.sin(stride)) * 0.025 * walk - push * 0.05, z);
    this.root.rotation.y = facing;

    this.legs.forEach(({ hip, knee }, i) => {
      const phase = stride + i * Math.PI;
      hip.rotation.x = Math.sin(phase) * lerp(0.5, 0.62, push) * walk + push * 0.22 - bow * 0.06;
      knee.rotation.x = Math.max(0, Math.cos(phase)) * 0.95 * walk + push * 0.12;
    });
    this.torso.rotation.x = push * 0.5 + walk * 0.05 + bow * 1.15;
    this.torso.rotation.y = Math.sin(stride) * 0.1 * walk;
    this.arms.forEach(({ shoulder, elbow }, i) => {
      const swing = Math.sin(stride + (1 - i) * Math.PI) * 0.45 * walk;
      const lifted = i === 0 ? raise : 0;
      const beckon = lifted * Math.sin(time * 5) * 0.16;
      shoulder.rotation.x = lerp(lerp(swing, -1.72, push), -2.7 + beckon, lifted) + bow * 0.5;
      shoulder.rotation.z = (i === 0 ? -1 : 1) * (0.08 + bow * 0.12);
      elbow.rotation.x = lerp(-0.22 - walk * 0.2, -0.16, push) - lifted * 0.2;
    });
  }
}

export type Path = (s: number) => readonly [x: number, z: number];

export class Crew {
  readonly group = new THREE.Group();
  private hands: Hand[];

  constructor() {
    this.hands = [
      new Hand("#a06f52", 1),
      new Hand("#5f3d2b", 1.04),
      new Hand("#c08d6d", 0.95),
      new Hand("#7d5440", 1.01),
    ];
    for (const hand of this.hands) this.group.add(hand.root);
    this.clear();
  }

  clear(): void {
    for (const hand of this.hands) hand.root.visible = false;
  }

  /**
   * Sends hand `i` along a path at change-time `s`. Gait and heading come from
   * the path itself, so feet stay honest however fast the show is running.
   */
  send(i: number, s: number, path: Path, pose: Pose, time: number, restFacing = 0): void {
    const hand = this.hands[i];
    const [x, z] = path(s);
    if (Math.abs(x) > 10.5) return;
    const [x0, z0] = path(s - 0.04);
    const [x1, z1] = path(s + 0.04);
    const vx = (x1 - x0) / 0.08;
    const vz = (z1 - z0) / 0.08;
    const speed = Math.hypot(vx, vz);
    const walk = clamp(speed / 1.1);
    const heading = speed > 0.02 ? Math.atan2(vx, vz) : restFacing;
    const settle = clamp(speed / 0.35);
    const turn = Math.atan2(Math.sin(heading - restFacing), Math.cos(heading - restFacing));
    hand.root.visible = true;
    hand.pose(x, z, restFacing + turn * settle, (x + z * 0.8) * 4.1, walk, pose, time);
  }

  /** The company line-up. */
  callBows(bow: number, time: number): void {
    this.hands.forEach((hand, i) => {
      hand.root.visible = true;
      hand.pose((i - 1.5) * 1.15, 1.35, 0, 0, 0, { bow }, time);
    });
  }
}

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { flatBack } from "./textures";

export interface Workshop {
  environment: THREE.Texture;
  load: (url: string) => THREE.Texture;
}

export function matte(color: string, roughness = 0.7, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function metal(shop: Workshop, color: string, roughness = 0.35): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.9,
    envMap: shop.environment,
    envMapIntensity: 0.22,
  });
}

export function glow(color: string, level = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#0b0b0d",
    roughness: 0.4,
    emissive: color,
    emissiveIntensity: level,
  });
}

export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radius = 0.02,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, h / 2, w / 2, d / 2)), material);
  mesh.position.set(x, y, z);
  return mesh;
}

export function rod(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 10),
    material,
  );
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    to.clone().sub(from).normalize(),
  );
  return mesh;
}

export function castAll(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData.noShadow) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export const DECK = 0.28;

/** A low rolling platform on castors. */
export class Wagon {
  readonly group = new THREE.Group();
  readonly half: number;
  private wheels: THREE.Object3D[] = [];

  constructor(shop: Workshop, width: number, depth: number, trim: string, z = 0) {
    this.half = width / 2;
    const top = matte("#241a16", 0.55);
    this.group.add(box(width, 0.1, depth, top, 0, DECK - 0.05, z));
    this.group.add(box(width + 0.04, 0.035, depth + 0.04, metal(shop, trim), 0, DECK - 0.1, z, 0.01));
    const rubber = matte("#0d0d0f", 0.6);
    const hub = metal(shop, "#b9bcc4");
    for (const x of [-0.46, -0.16, 0.16, 0.46]) {
      for (const side of [-1, 1]) {
        const wheel = new THREE.Group();
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 20), rubber);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.066, 5), hub);
        tyre.rotation.x = cap.rotation.x = Math.PI / 2;
        wheel.add(tyre, cap);
        wheel.position.set(x * width, 0.085, z + side * (depth / 2 - 0.1));
        this.wheels.push(wheel);
        this.group.add(wheel);
      }
    }
  }

  /** Turns the castors to match the distance travelled. */
  roll(x: number): void {
    for (const wheel of this.wheels) wheel.rotation.z = -x / 0.085;
  }
}

/** A painted wall with an honest timber-and-canvas back. */
export function flat(
  width: number,
  height: number,
  face: THREE.Material,
  mark: string,
): THREE.Group {
  const group = new THREE.Group();
  group.add(box(width, height, 0.08, face, 0, DECK + height / 2, 0.05));
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: flatBack(mark), roughness: 0.95 }),
  );
  back.rotation.y = Math.PI;
  back.position.set(0, DECK + height / 2, 0.005);
  group.add(back);
  return group;
}

/** A framed screen showing real software. */
export class Screen {
  readonly group = new THREE.Group();
  readonly surface: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private bezel: THREE.MeshStandardMaterial;

  constructor(
    shop: Workshop,
    options: {
      url: string;
      width: number;
      height: number;
      project: string;
      accent: string;
      /** Horizontal crop, for a picture split across two wagons. */
      crop?: [number, number];
      frame?: number;
    },
  ) {
    const { width, height, crop } = options;
    const frame = options.frame ?? 0.07;
    const map = shop.load(options.url);
    const geometry = new THREE.PlaneGeometry(width, height);
    if (crop) {
      const uv = geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, crop[0] + uv.getX(i) * (crop[1] - crop[0]));
    }
    this.surface = new THREE.Mesh(
      geometry,
      // Self-lit, so stage light never washes the picture out.
      new THREE.MeshBasicMaterial({ map, color: "#000000" }),
    );
    this.surface.position.z = 0.075;
    this.surface.userData.project = options.project;
    this.bezel = glow(options.accent);
    const shell = box(width + frame * 2, height + frame * 2, 0.14, matte("#141317", 0.4), 0, 0, 0, 0.05);
    const rim = box(width + frame * 2 + 0.05, height + frame * 2 + 0.05, 0.05, this.bezel, 0, 0, -0.03, 0.05);
    this.group.add(shell, rim, this.surface);
  }

  power(level: number): void {
    this.surface.material.color.setScalar(level * 1.55 + 0.02);
    this.bezel.emissiveIntensity = level * 0.85;
  }
}

/** Switch-on flicker for lamps and screens. */
export function strike(p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return p * (0.55 + 0.45 * Math.sign(Math.sin(p * 34)));
}

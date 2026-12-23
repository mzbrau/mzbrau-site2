import * as THREE from "three";
import { placard, planks, damask, velvet } from "./textures";
import { clamp, lerp, seeded, smooth } from "./timing";

/** Centre of the revolve, where every set plays. */
export const CENTRE_Z = -2.6;
export const REVOLVE_RADIUS = 3.9;
export const TRAP = { width: 5.2, depth: 3.2 };
const OPENING = { half: 6.6, shoulder: 5.7, crown: 7.5 };

const dummy = new THREE.Object3D();

function openingPoints(inset = 0): THREE.Vector2[] {
  const half = OPENING.half + inset;
  const points = [new THREE.Vector2(-half, 0)];
  for (let i = 0; i <= 40; i += 1) {
    const a = Math.PI - (i / 40) * Math.PI;
    // A flattened superellipse gives the arch square shoulders and a gentle crown.
    const c = Math.cos(a);
    const s = Math.sin(a);
    points.push(
      new THREE.Vector2(
        Math.sign(c) * Math.abs(c) ** 0.55 * half,
        OPENING.shoulder + Math.abs(s) ** 0.8 * (OPENING.crown - OPENING.shoulder + inset),
      ),
    );
  }
  points.push(new THREE.Vector2(half, 0));
  return points;
}

/** One hanging cloth whose folds deepen as it is gathered. */
class Drape {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>;
  private last = Number.NaN;
  private side: -1 | 1;
  private cols = 200;
  private rows = 14;

  constructor(side: -1 | 1, material: THREE.Material) {
    this.side = side;
    const geometry = new THREE.PlaneGeometry(1, 1, this.cols, this.rows);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** `open(lag)` returns openness; the hem asks for it slightly in the past so it trails the track. */
  set(open: (lag: number) => number): void {
    const signature = open(0) + open(0.5) * 3 + open(1) * 7;
    if (Math.abs(signature - this.last) < 1e-5) return;
    this.last = signature;
    const position = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const height = 8;
    let i = 0;
    for (let r = 0; r <= this.rows; r += 1) {
      const down = r / this.rows;
      const o = open(down);
      const width = lerp(7.15, 1.05, o);
      const depth = lerp(0.17, 0.3, o);
      for (let c = 0; c <= this.cols; c += 1) {
        // Keep texture u running left to right on both sides.
        const across = c / this.cols;
        const a = this.side === -1 ? across : 1 - across;
        const fold = a * Math.PI * 2 * 12;
        const wander = Math.sin(a * 17 + down * 1.4) * 0.5;
        const x = this.side * (7.05 - a * width);
        const z =
          Math.sin(fold + wander) * depth * (0.75 + down * 0.35) + Math.sin(a * 9) * 0.05 * down;
        const y = height * (1 - down) + 0.02 + Math.sin(fold * 0.5) * 0.012 * down;
        position.setXYZ(i, x, y, z);
        i += 1;
      }
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

export interface PlacardCopy {
  scene: string;
  title: string;
  accent: string;
}

export class House {
  readonly group = new THREE.Group();
  readonly revolve = new THREE.Group();
  readonly trapLid: THREE.Mesh;
  private drapes: Drape[] = [];
  private card!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private cards: THREE.Texture[] = [];
  private heads!: THREE.InstancedMesh;
  private bodies!: THREE.InstancedMesh;
  private patrons: { x: number; y: number; z: number; phase: number; size: number }[] = [];
  private houseLamps: THREE.MeshStandardMaterial;
  private footLenses: THREE.MeshStandardMaterial;
  private gold: THREE.MeshStandardMaterial;

  constructor(environment: THREE.Texture, cards: PlacardCopy[]) {
    this.gold = new THREE.MeshStandardMaterial({
      color: "#a87b34",
      metalness: 0.92,
      roughness: 0.36,
      envMap: environment,
      envMapIntensity: 0.3,
    });
    this.houseLamps = new THREE.MeshStandardMaterial({
      color: "#20140a",
      emissive: "#ffc27a",
      emissiveIntensity: 0,
    });
    this.footLenses = this.houseLamps.clone();

    this.trapLid = this.buildFloor();
    this.buildProscenium();
    this.buildMasking();
    this.buildAuditorium();
    this.buildAudience();
    this.cards = cards.map((card) => placard(card.scene, card.title, card.accent));
    this.buildEasel();
  }

  get textures(): THREE.Texture[] {
    return this.cards;
  }

  private add(mesh: THREE.Object3D, shadow = true): void {
    if (shadow) {
      mesh.traverse((child) => {
        child.castShadow = true;
        child.receiveShadow = true;
      });
    }
    this.group.add(mesh);
  }

  private buildFloor(): THREE.Mesh {
    const { map, bump } = planks();
    const boards = new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale: 1.2,
      roughness: 0.46,
      metalness: 0.02,
    });

    // The deck, with a bowed apron and a circular cut-out for the revolve.
    const deck = new THREE.Shape();
    deck.moveTo(-14, 9);
    deck.lineTo(-14, -1.6);
    deck.lineTo(-7.4, -1.6);
    deck.quadraticCurveTo(0, -4.6, 7.4, -1.6);
    deck.lineTo(14, -1.6);
    deck.lineTo(14, 9);
    const cut = new THREE.Path();
    cut.absarc(0, -CENTRE_Z, REVOLVE_RADIUS, 0, Math.PI * 2, true);
    deck.holes.push(cut);
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(deck, 48), boards);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    const disc = new THREE.Shape();
    disc.absarc(0, 0, REVOLVE_RADIUS - 0.018, 0, Math.PI * 2, false);
    const hatch = new THREE.Path();
    const hw = TRAP.width / 2;
    const hd = TRAP.depth / 2;
    hatch.moveTo(-hw, -hd);
    hatch.lineTo(-hw, hd);
    hatch.lineTo(hw, hd);
    hatch.lineTo(hw, -hd);
    disc.holes.push(hatch);
    const table = new THREE.Mesh(new THREE.ShapeGeometry(disc, 96), boards);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.revolve.position.z = CENTRE_Z;
    this.revolve.add(table);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(REVOLVE_RADIUS - 0.02, REVOLVE_RADIUS + 0.03, 96),
      new THREE.MeshStandardMaterial({ color: "#1a1412", metalness: 0.7, roughness: 0.4 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.004, CENTRE_Z);
    this.group.add(ring);

    // Trap shaft: four walls below the hatch.
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(TRAP.width, 6, TRAP.depth),
      new THREE.MeshStandardMaterial({ color: "#33241a", roughness: 0.95, side: THREE.BackSide }),
    );
    shaft.position.y = -3.02;
    this.revolve.add(shaft);

    const lidMap = map.clone();
    const lidBump = bump.clone();
    for (const texture of [lidMap, lidBump]) {
      texture.repeat.set(0.4 * TRAP.width, 0.4 * TRAP.depth);
      texture.offset.set(-0.4 * hw, -0.4 * hd);
    }
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(TRAP.width - 0.03, 0.12, TRAP.depth - 0.03),
      new THREE.MeshStandardMaterial({
        map: lidMap,
        bumpMap: lidBump,
        bumpScale: 1.2,
        roughness: 0.46,
      }),
    );
    lid.position.y = -0.062;
    lid.receiveShadow = true;
    lid.castShadow = true;
    this.revolve.add(lid);
    this.group.add(this.revolve);

    // Apron face with a gilt nosing.
    const lip: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const t = i / 40;
      const x = lerp(-7.4, 7.4, t);
      const z = 1.6 * (1 - t) ** 2 + 2 * (1 - t) * t * 4.6 + 1.6 * t * t;
      lip.push(new THREE.Vector3(x, 0, z));
    }
    const facePositions: number[] = [];
    const faceIndex: number[] = [];
    lip.forEach((p, i) => {
      facePositions.push(p.x, 0, p.z, p.x, -2.6, p.z);
      if (i < lip.length - 1) {
        const k = i * 2;
        faceIndex.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
    const face = new THREE.BufferGeometry();
    face.setAttribute("position", new THREE.Float32BufferAttribute(facePositions, 3));
    face.setIndex(faceIndex);
    face.computeVertexNormals();
    this.group.add(
      new THREE.Mesh(
        face,
        new THREE.MeshStandardMaterial({ color: "#2a120f", roughness: 0.6, side: THREE.DoubleSide }),
      ),
    );
    const curve = new THREE.CatmullRomCurve3(lip);
    for (const [y, r] of [
      [-0.03, 0.05],
      [-0.42, 0.03],
    ]) {
      const bead = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, r, 8), this.gold);
      bead.position.y = y;
      this.group.add(bead);
    }

    // Footlights in brass shells.
    const shells = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.105, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      this.gold,
      15,
    );
    const lenses = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.08, 16),
      this.footLenses,
      15,
    );
    for (let i = 0; i < 15; i += 1) {
      const p = curve.getPoint(0.06 + (i / 14) * 0.88);
      dummy.position.set(p.x, 0.02, p.z - 0.14);
      dummy.rotation.set(Math.PI / 2 - 0.35, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      shells.setMatrixAt(i, dummy.matrix);
      dummy.position.z -= 0.012;
      dummy.rotation.set(-0.35, Math.PI, 0);
      dummy.updateMatrix();
      lenses.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(shells, lenses);
    return lid;
  }

  private buildProscenium(): void {
    const wall = new THREE.Shape();
    wall.moveTo(-18, -3);
    wall.lineTo(18, -3);
    wall.lineTo(18, 14);
    wall.lineTo(-18, 14);
    // The hole runs below the deck so the sill never fights with the boards.
    const edge = openingPoints();
    const hole = new THREE.Path([
      new THREE.Vector2(OPENING.half, -2.9),
      ...edge.reverse(),
      new THREE.Vector2(-OPENING.half, -2.9),
    ]);
    wall.holes.push(hole);
    const paper = damask();
    paper.repeat.set(0.55, 0.55);
    const arch = new THREE.Mesh(
      new THREE.ExtrudeGeometry(wall, { depth: 0.8, bevelEnabled: false, curveSegments: 40 }),
      new THREE.MeshStandardMaterial({ map: paper, roughness: 0.82 }),
    );
    arch.position.z = 0.8;
    this.add(arch);

    for (const [inset, radius, z] of [
      [0.04, 0.09, 1.62],
      [0.3, 0.17, 1.66],
      [0.58, 0.08, 1.64],
      [0.86, 0.04, 1.62],
    ]) {
      const path = new THREE.CatmullRomCurve3(
        openingPoints(inset).map((p) => new THREE.Vector3(p.x, p.y, z)),
        false,
        "catmullrom",
        0.1,
      );
      this.add(new THREE.Mesh(new THREE.TubeGeometry(path, 260, radius, 10), this.gold));
    }

    // Gilt rosettes between the mouldings.
    const path = new THREE.CatmullRomCurve3(
      openingPoints(0.72).map((p) => new THREE.Vector3(p.x, p.y, 1.66)),
    );
    const count = 74;
    const rosettes = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.055, 0.03, 6, 10),
      this.gold,
      count,
    );
    for (let i = 0; i < count; i += 1) {
      dummy.position.copy(path.getPointAt((i + 0.5) / count));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      rosettes.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(rosettes);

    // Crown cartouche: a shell held between two scrolls.
    const crest = new THREE.Group();
    for (let i = 0; i < 9; i += 1) {
      const a = lerp(-1.15, 1.15, i / 8);
      const rib = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), this.gold);
      rib.scale.set(0.6, 3.1 - Math.abs(a) * 0.9, 0.7);
      rib.position.set(Math.sin(a) * 0.42, Math.cos(a) * 0.4, 0);
      rib.rotation.z = -a;
      crest.add(rib);
    }
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), this.gold);
    crest.add(boss);
    for (const side of [-1, 1]) {
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 24, 4.6), this.gold);
      scroll.position.set(side * 0.78, 0, 0);
      scroll.scale.x = side;
      crest.add(scroll);
    }
    crest.position.set(0, OPENING.crown + 0.36, 1.86);
    this.add(crest);

    // Pilasters flanking the opening.
    const stone = new THREE.MeshStandardMaterial({ color: "#4a2a22", roughness: 0.7 });
    for (const side of [-1, 1]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1, 11, 0.3), stone);
      pilaster.position.set(side * 8.35, 3, 1.7);
      this.add(pilaster);
      for (let i = -1; i <= 1; i += 1) {
        const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.2, 8), this.gold);
        flute.position.set(side * 8.35 + i * 0.26, 3.1, 1.86);
        this.add(flute);
      }
      for (const y of [-0.15, 6.4]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.3, 0.46), this.gold);
        cap.position.set(side * 8.35, y, 1.74);
        this.add(cap);
      }
    }
  }

  private buildMasking(): void {
    const cloth = velvet();
    const red = new THREE.MeshPhysicalMaterial({
      map: cloth,
      color: "#b9a0a0",
      roughness: 0.86,
      sheen: 0.55,
      sheenColor: new THREE.Color("#ff4a55"),
      sheenRoughness: 0.4,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1] as const) {
      const drape = new Drape(side, red);
      drape.mesh.position.z = 0.34;
      this.drapes.push(drape);
      this.group.add(drape.mesh);
    }
    this.setCurtain(() => 0);

    // Swagged grand drape across the head of the opening.
    const swag = new THREE.PlaneGeometry(1, 1, 260, 12);
    const position = swag.attributes.position as THREE.BufferAttribute;
    let i = 0;
    for (let r = 0; r <= 12; r += 1) {
      for (let c = 0; c <= 260; c += 1) {
        const across = c / 260;
        const down = r / 12;
        const lobe = Math.abs(Math.sin(across * Math.PI * 5));
        const drop = 0.95 + lobe ** 0.7 * 0.55;
        position.setXYZ(
          i,
          lerp(-7, 7, across),
          7.75 - down * drop,
          0.62 +
            Math.sin(across * Math.PI * 2 * 30) * 0.06 * (1 - lobe * 0.6) +
            Math.sin(down * Math.PI) * lobe * 0.16,
        );
        i += 1;
      }
    }
    swag.computeVertexNormals();
    this.add(new THREE.Mesh(swag, red));

    // Black legs and borders hide the wings and the fly floor.
    const black = new THREE.MeshStandardMaterial({
      color: "#0b0a0d",
      roughness: 0.98,
      side: THREE.DoubleSide,
    });
    for (const z of [-0.05, -5, -6.6]) {
      for (const side of [-1, 1]) {
        const leg = new THREE.PlaneGeometry(4.4, 8.4, 60, 1);
        const p = leg.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < p.count; k += 1) p.setZ(k, Math.sin(p.getX(k) * 13) * 0.09);
        leg.computeVertexNormals();
        const mesh = new THREE.Mesh(leg, black);
        mesh.position.set(side * (z < -1 ? 8 : 8.15), 4.2, z);
        this.add(mesh);
      }
      const border = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), black);
      border.position.set(0, 8.05, z - 0.4);
      this.group.add(border);
    }
  }

  private buildAuditorium(): void {
    const paper = damask();
    paper.repeat.set(4, 4);
    const wallMaterial = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.88 });
    const front = new THREE.MeshStandardMaterial({ color: "#5b1a20", roughness: 0.7 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 17), wallMaterial);
      wall.rotation.y = -side * Math.PI * 0.5;
      wall.position.set(side * 10.8, 5.5, 12.5);
      this.group.add(wall);

      for (const y of [1.5, 4.7]) {
        for (const z of [4.4, 8]) {
          const box = new THREE.Group();
          const balcony = new THREE.Mesh(
            new THREE.CylinderGeometry(1.55, 1.3, 0.95, 32, 1, false, 0, Math.PI),
            front,
          );
          const rail = new THREE.Mesh(
            new THREE.TorusGeometry(1.56, 0.07, 8, 40, Math.PI),
            this.gold,
          );
          rail.rotation.x = Math.PI / 2;
          rail.rotation.z = -Math.PI / 2;
          rail.position.y = 0.5;
          const base = rail.clone();
          base.scale.setScalar(0.86);
          base.position.y = -0.46;
          box.add(balcony, rail, base);
          for (const a of [0.5, 1.57, 2.64]) {
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), this.houseLamps);
            lamp.position.set(Math.sin(a) * 1.62, 0.12, Math.cos(a) * 1.62);
            box.add(lamp);
          }
          box.position.set(side * 10.8, y, z);
          box.rotation.y = side === 1 ? Math.PI : 0;
          this.group.add(box);
        }
      }
    }
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshStandardMaterial({ color: "#1c090c", roughness: 1 }),
    );
    pit.rotation.x = -Math.PI / 2 - 0.06;
    pit.position.set(0, -0.9, 10);
    this.group.add(pit);
  }

  private buildAudience(): void {
    const rand = seeded(733);
    const seats: THREE.Matrix4[] = [];
    [5.3, 6.4, 7.5, 8.6].forEach((z, row) => {
      const y = 0.66 + row * 0.13;
      const offset = row % 2 ? 0.36 : 0;
      for (let x = -9.4 + offset; x <= 9.4; x += 0.74) {
        dummy.position.set(x, y - 0.5, z + 0.16);
        dummy.rotation.set(-0.08, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        seats.push(dummy.matrix.clone());
        if (rand() < 0.2) continue;
        this.patrons.push({
          x: x + (rand() - 0.5) * 0.14,
          y: y + (rand() - 0.5) * 0.1,
          z,
          phase: rand() * Math.PI * 2,
          size: 0.92 + rand() * 0.18,
        });
      }
    });
    const seatGeometry = new THREE.CapsuleGeometry(0.2, 0.34, 6, 14);
    seatGeometry.rotateZ(Math.PI / 2);
    seatGeometry.scale(0.9, 1.7, 0.5);
    const seatMesh = new THREE.InstancedMesh(
      seatGeometry,
      new THREE.MeshStandardMaterial({ color: "#5c111b", roughness: 0.8 }),
      seats.length,
    );
    seats.forEach((matrix, i) => seatMesh.setMatrixAt(i, matrix));

    const cloth = new THREE.MeshStandardMaterial({ color: "#1d1a22", roughness: 0.85 });
    this.heads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.125, 18, 14).scale(0.88, 1.12, 0.95),
      new THREE.MeshStandardMaterial({ color: "#3a2820", roughness: 0.62 }),
      this.patrons.length,
    );
    const torso = new THREE.CapsuleGeometry(0.17, 0.34, 6, 14).scale(1.35, 1, 0.8);
    this.bodies = new THREE.InstancedMesh(torso, cloth, this.patrons.length);
    this.heads.frustumCulled = false;
    this.bodies.frustumCulled = false;
    this.group.add(seatMesh, this.heads, this.bodies);
    this.setAudience(0, 0);
  }

  private buildEasel(): void {
    const wood = new THREE.MeshStandardMaterial({ color: "#5a3820", roughness: 0.6 });
    const easel = new THREE.Group();
    const strut = (x0: number, x1: number, z0: number, z1: number) => {
      const from = new THREE.Vector3(x0, 0, z0);
      const to = new THREE.Vector3(x1, 1.95, z1);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.03, from.distanceTo(to), 8),
        wood,
      );
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        to.clone().sub(from).normalize(),
      );
      easel.add(mesh);
    };
    strut(-0.42, -0.06, 0.1, -0.06);
    strut(0.42, 0.06, 0.1, -0.06);
    strut(0, 0, -0.6, -0.1);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.1), this.gold);
    ledge.position.set(0, 0.6, 0.1);
    easel.add(ledge);
    this.card = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 1.14),
      new THREE.MeshStandardMaterial({
        roughness: 0.8,
        side: THREE.DoubleSide,
        map: this.cards[0],
        emissiveMap: this.cards[0],
        emissive: "#ffffff",
        emissiveIntensity: 0.1,
      }),
    );
    this.card.position.set(0, 1.2, 0.12);
    this.card.rotation.x = -0.07;
    easel.add(this.card);
    easel.position.set(-5.35, 0, 1.55);
    easel.rotation.y = 0.32;
    this.add(easel);
  }

  /** Turns the act card. `turn` runs 0..1; the face changes when it is edge-on. */
  setCard(from: number, to: number, turn: number, light: number): void {
    const texture = this.cards[turn < 0.5 ? from : to];
    const material = this.card.material;
    material.map = texture;
    material.emissiveMap = texture;
    material.emissiveIntensity = 0.03 + light * 0.2;
    this.card.rotation.y = turn < 0.5 ? turn * Math.PI : (turn - 1) * Math.PI;
  }

  setCurtain(open: (lag: number) => number): void {
    for (const drape of this.drapes) drape.set((lag) => smooth(clamp(open(lag))));
  }

  setHouseLights(house: number, foot: number): void {
    this.houseLamps.emissiveIntensity = house * 5;
    this.footLenses.emissiveIntensity = foot * 7;
    this.gold.envMapIntensity = 0.1 + house * 0.5 + foot * 0.12;
  }

  /** `ovation` lifts the house to its feet. */
  setAudience(ovation: number, time: number): void {
    this.patrons.forEach((p, i) => {
      const keen = clamp(ovation * 1.7 - (p.phase / 6.283) * 0.7);
      const clap = keen * Math.abs(Math.sin(time * 7 + p.phase)) * 0.035;
      const breath = Math.sin(time * 0.8 + p.phase) * 0.006;
      const y = p.y + smooth(keen) * 0.42 + clap + breath;
      const sway = Math.sin(time * 0.5 + p.phase) * 0.012;
      dummy.position.set(p.x + sway, y, p.z);
      dummy.rotation.set(0, Math.sin(time * 0.23 + p.phase * 2) * 0.25, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      this.heads.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y - 0.42 * p.size, p.z + 0.02);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.bodies.setMatrixAt(i, dummy.matrix);
    });
    this.heads.instanceMatrix.needsUpdate = true;
    this.bodies.instanceMatrix.needsUpdate = true;
  }
}

import * as THREE from "three";
import { CENTRE_Z } from "./house";
import { softDot } from "./textures";
import { seeded } from "./timing";

/** One lighting state. Levels are 0..1 like channels on a desk. */
export interface Look {
  key: THREE.Color;
  left: THREE.Color;
  right: THREE.Color;
  cycLow: THREE.Color;
  cycHigh: THREE.Color;
}

export interface Levels {
  house: number;
  foot: number;
  key: number;
  top: number;
  back: number;
  cyc: number;
  /** Blue running lights the crew work under. */
  blue: number;
  follow: number;
  trap: number;
}

export function look(
  key: string,
  left: string,
  right: string,
  cycLow: string,
  cycHigh: string,
): Look {
  return {
    key: new THREE.Color(key),
    left: new THREE.Color(left),
    right: new THREE.Color(right),
    cycLow: new THREE.Color(cycLow),
    cycHigh: new THREE.Color(cycHigh),
  };
}

const beamVertex = /* glsl */ `
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vPos;
  varying vec3 vWorld;
  void main() {
    vAlong = 1.0 - uv.y;
    vNormalV = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vPos = mv.xyz;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const beamFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLevel;
  uniform float uTime;
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vPos;
  varying vec3 vWorld;
  float wave(vec3 p) {
    return sin(p.x * 1.7 + uTime * 0.21) * sin(p.y * 1.3 - uTime * 0.17) * sin(p.z * 1.9 + uTime * 0.13);
  }
  void main() {
    float facing = abs(dot(normalize(vNormalV), normalize(vPos)));
    float edge = pow(clamp(facing, 0.0, 1.0), 2.6);
    float fall = pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.35) * smoothstep(0.0, 0.03, vAlong);
    float haze = 0.78 + 0.32 * wave(vWorld) + 0.2 * wave(vWorld * 2.3 + 4.0);
    gl_FragColor = vec4(uColor * uLevel * edge * fall * haze, 1.0);
  }
`;

type BeamRole = "top" | "left" | "right" | "follow" | "trap";

class Beam {
  readonly mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private from: THREE.Vector3;

  constructor(from: THREE.Vector3, length: number, spread: number) {
    this.from = from;
    const geometry = new THREE.CylinderGeometry(0.09, length * Math.tan(spread), length, 48, 1, true);
    geometry.translate(0, -length / 2, 0);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: {
          uColor: { value: new THREE.Color() },
          uLevel: { value: 0 },
          uTime: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.position.copy(from);
    this.mesh.frustumCulled = false;
  }

  set(target: THREE.Vector3, color: THREE.Color, level: number, time: number): void {
    this.mesh.visible = level > 0.002;
    if (!this.mesh.visible) return;
    down.subVectors(target, this.from).normalize();
    this.mesh.quaternion.setFromUnitVectors(minusY, down);
    const { uniforms } = this.mesh.material;
    uniforms.uColor.value.copy(color);
    uniforms.uLevel.value = level;
    uniforms.uTime.value = time;
  }
}

const down = new THREE.Vector3();
const minusY = new THREE.Vector3(0, -1, 0);
const tungsten = new THREE.Color("#ff8a3c");
const white = new THREE.Color("#ffe9cc");
const scratch = new THREE.Color();

export class Rig {
  readonly group = new THREE.Group();
  readonly followTarget = new THREE.Vector3(0, 2, -1);
  private keyL: THREE.SpotLight;
  private keyR: THREE.SpotLight;
  private top: THREE.SpotLight;
  private backL: THREE.SpotLight;
  private backR: THREE.SpotLight;
  private follow: THREE.SpotLight;
  private blue: THREE.DirectionalLight;
  private bounce: THREE.HemisphereLight;
  private house: THREE.PointLight[] = [];
  private foot: THREE.PointLight[] = [];
  /** Stage light washing back over the front rows and the gilding. */
  private spill: THREE.PointLight;
  /** Half-angle of the follow spot; the opening uses a wide iris. */
  followIris = 0.1;
  /** A bare bulb the stage can carry about: the ghost light, or the glow under the trap. */
  readonly practical: THREE.PointLight;
  private cyc: THREE.ShaderMaterial;
  private lenses: { mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; role: number }[] =
    [];
  private beams: { beam: Beam; target: THREE.Vector3; role: BeamRole }[] =
    [];
  private dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;

  constructor(lite: boolean) {
    const spot = (
      x: number,
      y: number,
      z: number,
      angle: number,
      penumbra: number,
      shadow: number,
      tx = 0,
      ty = 1.4,
      tz = CENTRE_Z,
    ): THREE.SpotLight => {
      const light = new THREE.SpotLight("#ffffff", 0, 0, angle, penumbra, 2);
      light.position.set(x, y, z);
      light.target.position.set(tx, ty, tz);
      if (shadow) {
        light.castShadow = true;
        light.shadow.mapSize.setScalar(shadow);
        light.shadow.bias = -0.0006;
        light.shadow.normalBias = 0.03;
        light.shadow.radius = 5;
        light.shadow.camera.near = 1;
        light.shadow.camera.far = 26;
      }
      this.group.add(light, light.target);
      return light;
    };

    this.keyL = spot(-6.2, 9.5, 11, 0.4, 0.75, lite ? 1024 : 2048);
    this.keyR = spot(6.6, 9.5, 11, 0.4, 0.8, 0);
    this.top = spot(0, 9.6, CENTRE_Z + 3, 0.4, 0.7, lite ? 0 : 1024, 0, 0, CENTRE_Z + 0.9);
    this.backL = spot(-4.6, 7.2, -6.2, 0.62, 0.7, lite ? 0 : 1024, 0.6, 0, -0.6);
    this.backR = spot(4.6, 7.2, -6.2, 0.62, 0.7, 0, -0.6, 0, -0.6);
    this.follow = spot(0, 8.4, 15, 0.1, 0.28, 0);

    this.blue = new THREE.DirectionalLight("#4f74ff", 0);
    this.blue.position.set(-4, 7, -7);
    this.bounce = new THREE.HemisphereLight("#ffffff", "#2a160c", 0.05);
    this.practical = new THREE.PointLight("#ffb45e", 0, 9, 1.6);
    this.practical.position.set(0, -1.3, CENTRE_Z + 0.6);
    this.spill = new THREE.PointLight("#ffffff", 0, 16, 1.4);
    this.spill.position.set(0, 5.2, 2.9);
    this.group.add(this.blue, this.bounce, this.practical, this.spill);

    for (const x of [-6, 6]) {
      const light = new THREE.PointLight("#ffb978", 0, 26, 1.7);
      light.position.set(x, 6.5, 8);
      this.house.push(light);
      this.group.add(light);
    }
    for (const x of lite ? [0] : [-3.8, 0, 3.8]) {
      const light = new THREE.PointLight("#ff9d4d", 0, 9, 1.6);
      light.position.set(x, 0.35, 2.3);
      this.foot.push(light);
      this.group.add(light);
    }

    this.cyc = new THREE.ShaderMaterial({
      uniforms: {
        uLow: { value: new THREE.Color() },
        uHigh: { value: new THREE.Color() },
        uLevel: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: /* glsl */ `
        uniform vec3 uLow; uniform vec3 uHigh; uniform float uLevel; uniform float uTime;
        varying vec2 vUv;
        void main() {
          float low = exp(-vUv.y * 4.6);
          float cans = 0.86 + 0.14 * cos(vUv.x * 6.2831 * 7.0) * exp(-vUv.y * 3.0);
          float drift = 0.93 + 0.07 * sin(vUv.x * 9.0 + uTime * 0.12 + sin(vUv.y * 6.0));
          float sides = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
          vec3 c = uLow * low * 1.15 * cans + uHigh * (0.16 + 0.5 * smoothstep(1.0, 0.15, vUv.y));
          gl_FragColor = vec4(c * uLevel * drift * mix(0.45, 1.0, sides), 1.0);
        }`,
    });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(18, 9.5), this.cyc);
    cloth.position.set(0, 4.6, -7.6);
    this.group.add(cloth);

    this.hangFixtures(lite);
    this.dust = this.scatterDust(lite ? 160 : 420);
    this.group.add(this.dust);
  }

  private hangFixtures(lite: boolean): void {
    const steel = new THREE.MeshStandardMaterial({ color: "#17161a", metalness: 0.6, roughness: 0.5 });
    const can = new THREE.CylinderGeometry(0.13, 0.17, 0.46, 16);
    for (const [y, z] of [
      [6.55, -0.75],
      [6.45, -5.7],
    ]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 13, 8), steel);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, y + 0.42, z);
      this.group.add(pipe);
      for (let i = 0; i < 7; i += 1) {
        const x = lerpAcross(-5, 5, i / 6);
        const head = new THREE.Group();
        const body = new THREE.Mesh(can, steel);
        const lens = new THREE.Mesh(
          new THREE.CircleGeometry(0.14, 20),
          new THREE.MeshBasicMaterial({ color: "#000000", side: THREE.DoubleSide }),
        );
        lens.position.y = -0.235;
        lens.rotation.x = Math.PI / 2;
        const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 16, Math.PI), steel);
        yoke.position.y = 0.1;
        head.add(body, lens, yoke);
        head.position.set(x, y, z);
        head.rotation.x = z < -3 ? -0.55 : 0.12;
        head.rotation.z = -x * 0.06;
        this.group.add(head);
        this.lenses.push({ mesh: lens, role: z < -3 ? (x < 0 ? 1 : 2) : 0 });
      }
    }

    const addBeam = (
      from: [number, number, number],
      to: [number, number, number],
      length: number,
      spread: number,
      role: BeamRole,
    ) => {
      const beam = new Beam(new THREE.Vector3(...from), length, spread);
      this.beams.push({ beam, target: new THREE.Vector3(...to), role });
      this.group.add(beam.mesh);
    };
    addBeam([-5, 6.3, -0.75], [-3, 0, -1.4], 7, 0.13, "top");
    addBeam([5, 6.3, -0.75], [3, 0, -1.4], 7, 0.13, "top");
    addBeam([-3.33, 6.2, -5.7], [-0.6, 0, -0.4], 8.6, 0.15, "left");
    addBeam([3.33, 6.2, -5.7], [0.6, 0, -0.4], 8.6, 0.15, "right");
    if (!lite) {
      addBeam([-5, 6.2, -5.7], [-3.6, 0, -0.8], 8.4, 0.12, "left");
      addBeam([5, 6.2, -5.7], [3.6, 0, -0.8], 8.4, 0.12, "right");
    }
    addBeam([0, 8.4, 15], [0, 2, -1], 19, 0.085, "follow");
    // Light pouring up out of the open trap.
    addBeam([-1.3, -2.6, CENTRE_Z - 1.1], [-1.9, 6, CENTRE_Z - 1.6], 8.5, 0.24, "trap");
    addBeam([1.3, -2.6, CENTRE_Z - 1.1], [1.9, 6, CENTRE_Z - 1.6], 8.5, 0.24, "trap");
  }

  private scatterDust(count: number): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
    const rand = seeded(97);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (rand() - 0.5) * 12;
      positions[i * 3 + 1] = rand() * 6.4;
      positions[i * 3 + 2] = -6 + rand() * 9;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        map: softDot(),
        size: 0.035,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  }

  set(state: Look, level: Levels, time: number): void {
    // Tungsten runs warm as it dims, so low keys drift towards amber.
    const key = scratch.copy(tungsten).lerp(state.key, Math.min(1, level.key * 1.3));
    this.keyL.color.copy(key);
    this.keyR.color.copy(key);
    this.keyL.intensity = level.key * 620;
    this.keyR.intensity = level.key * 430;
    this.top.color.copy(white).lerp(state.key, 0.45);
    this.top.intensity = level.top * 250;
    this.backL.color.copy(state.left);
    this.backR.color.copy(state.right);
    this.backL.intensity = level.back * 420;
    this.backR.intensity = level.back * 420;
    this.blue.intensity = level.blue * 2.1;
    this.follow.color.copy(white);
    this.follow.intensity = level.follow * 1500;
    this.follow.angle = this.followIris;
    this.follow.target.position.copy(this.followTarget);
    this.practical.intensity = level.trap * 46;
    for (const light of this.house) light.intensity = level.house * 105;
    for (const light of this.foot) light.intensity = level.foot * (this.foot.length > 1 ? 13 : 30);

    this.bounce.color.set("#5f7dff").multiplyScalar(level.blue * 1.5);
    this.bounce.color.add(key.multiplyScalar(level.key * 0.5 + level.top * 0.12));
    this.bounce.color.add(tungsten.clone().multiplyScalar(level.house * 0.35));
    this.bounce.intensity = 0.9;

    this.spill.color.copy(state.cycLow).lerp(state.key, 0.35);
    this.spill.intensity = level.cyc * 5 + level.back * 5 + level.top * 3 + level.foot * 4;

    // During changes the backcloth holds a little moonlight, so the crew read as silhouettes.
    const { uniforms } = this.cyc;
    uniforms.uLow.value.copy(state.cycLow).multiplyScalar(level.cyc);
    uniforms.uHigh.value.copy(state.cycHigh).multiplyScalar(level.cyc);
    uniforms.uLow.value.add(scratch.set("#3f63d8").multiplyScalar(level.blue * 0.5));
    uniforms.uHigh.value.add(scratch.set("#1c348f").multiplyScalar(level.blue * 0.55));
    uniforms.uLevel.value = 1;
    uniforms.uTime.value = time;

    for (const lens of this.lenses) {
      const color = lens.role === 0 ? this.top.color : lens.role === 1 ? state.left : state.right;
      const amount = lens.role === 0 ? level.top * 2.6 : level.back * 2.6;
      lens.mesh.material.color.copy(color).multiplyScalar(amount + level.blue * 0.05);
    }
    for (const { beam, target, role } of this.beams) {
      if (role === "follow") {
        const spread = Math.tan(this.followIris) / Math.tan(0.085);
        beam.mesh.scale.set(spread, 1, spread);
        beam.set(this.followTarget, white, level.follow * 0.05, time);
      } else if (role === "trap") {
        beam.set(target, this.practical.color, this.practical.position.y < 0 ? level.trap * 0.42 : 0, time);
      } else if (role === "top") {
        beam.set(target, this.top.color, level.top * 0.13, time);
      } else {
        beam.set(target, role === "left" ? state.left : state.right, level.back * 0.34, time);
      }
    }

    const glow = Math.max(level.top, level.back, level.follow * 0.6, level.blue * 0.3);
    this.dust.material.opacity = glow * 0.5;
    this.dust.material.color.copy(state.key).lerp(white, 0.5);
    this.dust.position.set(Math.sin(time * 0.07) * 0.5, Math.sin(time * 0.05) * 0.3, 0);
    this.dust.rotation.y = Math.sin(time * 0.03) * 0.08;
  }
}

function lerpAcross(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

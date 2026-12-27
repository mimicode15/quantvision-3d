import * as THREE from "three";
import type { Vec3 } from "../math/quantum";
import { blochToWorld } from "./coords";
import {
  LABEL_DISTANCE,
  axisSegments,
  phaseTickSegments,
  sphereWireSegments,
  tickSegments,
  toWorldPositions,
} from "./geometry";
import { COLORS, FONTS } from "./theme";

const LABEL_FONT_PX = 72;
const WORLD_PER_PX = 0.0014;
const SANS_FONT = '"Montserrat", -apple-system, BlinkMacSystemFont, sans-serif';

export interface CardinalPole {
  readonly id: string;
  readonly ket: string;
  readonly name: string;
  readonly thetaDeg: number;
  readonly phiDeg: number;
  readonly bloch: Vec3;
  readonly p0: number;
  readonly p1: number;
}

export const CARDINAL_POLES: readonly CardinalPole[] = [
  {
    id: "zero",
    ket: "|0⟩",
    name: "North Pole · Computational Zero",
    thetaDeg: 0,
    phiDeg: 0,
    bloch: [0, 0, 1],
    p0: 1,
    p1: 0,
  },
  {
    id: "one",
    ket: "|1⟩",
    name: "South Pole · Computational One",
    thetaDeg: 180,
    phiDeg: 0,
    bloch: [0, 0, -1],
    p0: 0,
    p1: 1,
  },
  {
    id: "plus",
    ket: "|+⟩",
    name: "+X Equator · Equal Superposition",
    thetaDeg: 90,
    phiDeg: 0,
    bloch: [1, 0, 0],
    p0: 0.5,
    p1: 0.5,
  },
  {
    id: "minus",
    ket: "|−⟩",
    name: "−X Equator · Opposite Phase",
    thetaDeg: 90,
    phiDeg: 180,
    bloch: [-1, 0, 0],
    p0: 0.5,
    p1: 0.5,
  },
  {
    id: "plus-i",
    ket: "|+i⟩",
    name: "+Y Equator · +90° Phase",
    thetaDeg: 90,
    phiDeg: 90,
    bloch: [0, 1, 0],
    p0: 0.5,
    p1: 0.5,
  },
  {
    id: "minus-i",
    ket: "|−i⟩",
    name: "−Y Equator · −90° Phase",
    thetaDeg: 90,
    phiDeg: 270,
    bloch: [0, -1, 0],
    p0: 0.5,
    p1: 0.5,
  },
];

async function waitForEditorialFonts(): Promise<void> {
  if (!("fonts" in document)) return;
  try {
    await Promise.race([
      document.fonts.load(`600 ${LABEL_FONT_PX}px "Montserrat"`),
      new Promise<void>((resolve) => setTimeout(resolve, 1000)),
    ]);
  } catch {
    // System fallback fonts render cleanly without blocking scene boot.
  }
}

function lines(points: readonly Vec3[], color: string, opacity: number, order: number) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(toWorldPositions(points), 3));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
  });
  const object = new THREE.LineSegments(geometry, material);
  object.renderOrder = order;
  return object;
}

/**
 * Custom Frosted Vellum & Glass Sphere Shader:
 * - Warm archival vellum translucency (#FAF8F3) across the core
 * - Soft Fresnel rim lighting in muted scientific teal (#3A827D)
 * - Engraved 45° major & 15° fine latitude/longitude meridian lines that fade
 *   smoothly at grazing angles so the sphere reads like precision optical glass.
 */
function frostedVellumShell(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uVellumColor: { value: new THREE.Color("#faf8f3") },
      uRimColor: { value: new THREE.Color(COLORS.parchment) },
      uEngraveColor: { value: new THREE.Color(COLORS.tealDeep) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uVellumColor;
      uniform vec3 uRimColor;
      uniform vec3 uEngraveColor;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocalPos;

      const float PI = 3.14159265359;

      float gridLine(float coord, float stepRad, float width) {
        float m = abs(mod(coord + stepRad * 0.5, stepRad) - stepRad * 0.5);
        return 1.0 - smoothstep(0.0, width, m);
      }

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vView);
        float facing = clamp(dot(n, v), 0.0, 1.0);
        float rim = pow(1.0 - facing, 2.6);

        // Spherical angles in world space (Y is up = Bloch Z)
        float lat = asin(clamp(vLocalPos.y, -1.0, 1.0));
        float lon = atan(vLocalPos.x, vLocalPos.z);

        // Fade engraving softly at grazing edges and near the poles to avoid aliasing
        float grazingFade = smoothstep(0.14, 0.55, facing);
        float poleFade = smoothstep(0.08, 0.35, cos(lat));

        float majorLat = gridLine(lat, PI / 4.0, 0.011);
        float minorLat = gridLine(lat, PI / 12.0, 0.0065) * 0.42;
        float majorLon = gridLine(lon, PI / 4.0, 0.011) * poleFade;
        float minorLon = gridLine(lon, PI / 12.0, 0.0065) * 0.36 * poleFade;

        float engrave = clamp(max(max(majorLat, minorLat), max(majorLon, minorLon)), 0.0, 1.0) * grazingFade;

        // Subtle top-left drafting light sheen on the vellum shell
        float sheen = pow(clamp(dot(n, normalize(vec3(-0.35, 0.72, 0.6))), 0.0, 1.0), 4.0) * 0.14;

        vec3 baseColor = mix(uVellumColor, uRimColor, rim * 0.72);
        vec3 finalColor = mix(baseColor, uEngraveColor, engrave * 0.45);
        float alpha = 0.09 + sheen + rim * 0.24 + engrave * 0.085;

        gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.45));
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), material);
  mesh.renderOrder = 0;
  return mesh;
}

/** Soft radial ambient contact shadow beneath the sphere so it feels physically grounded. */
function groundContactShadow(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uInk: { value: new THREE.Color(COLORS.tealDeep) },
      uTeal: { value: new THREE.Color(COLORS.parchment) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uInk;
      uniform vec3 uTeal;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float core = exp(-d * d * 4.8) * 0.11;
        float halo = exp(-d * d * 1.9) * 0.05;
        vec3 col = mix(uTeal, uInk, smoothstep(0.65, 0.0, d));
        float alpha = (core + halo) * smoothstep(1.0, 0.72, d);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.18;
  mesh.renderOrder = -1;
  return mesh;
}

/** Flat scientific-teal equatorial phase dial. */
function phaseDisc(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 96),
    new THREE.MeshBasicMaterial({
      color: COLORS.parchment,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2; // CircleGeometry faces +Z; lay it flat
  mesh.renderOrder = 1;
  return mesh;
}

function label(
  text: string,
  size: number,
  color: string,
  family: string,
  weight = "500",
): THREE.Sprite {
  const px = Math.round(LABEL_FONT_PX * size);
  const font = `${weight} ${px}px ${family}`;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d canvas unavailable");

  ctx.font = font;
  const pad = Math.ceil(px * 0.25);
  const width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  const height = Math.ceil(px * 1.35) + pad * 2;
  canvas.width = width;
  canvas.height = height;

  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.scale.set(width * WORLD_PER_PX, height * WORLD_PER_PX, 1);
  sprite.renderOrder = 10;
  return sprite;
}

const BASIS_LABELS: { text: string; at: Vec3 }[] = [
  { text: "|0⟩", at: [0, 0, LABEL_DISTANCE] },
  { text: "|1⟩", at: [0, 0, -LABEL_DISTANCE] },
  { text: "|+⟩", at: [LABEL_DISTANCE, 0, 0] },
  { text: "|−⟩", at: [-LABEL_DISTANCE, 0, 0] },
  { text: "|+i⟩", at: [0, LABEL_DISTANCE, 0] },
  { text: "|−i⟩", at: [0, -LABEL_DISTANCE, 0] },
];

const AXIS_LABELS: { text: string; at: Vec3 }[] = [
  { text: "x", at: [1.58, 0, 0] },
  { text: "y", at: [0, 1.58, 0] },
  { text: "z", at: [0, 0, 1.58] },
];

/** The static part of the scene: frosted vellum shell, shadow, axes, ticks, phase dial, pole anchors and labels. */
export class SphereMesh {
  readonly group = new THREE.Group();
  readonly poleHitTargets: THREE.Mesh[] = [];
  private readonly poleDots = new Map<string, THREE.Mesh>();
  private readonly wireLayer: THREE.Group;
  private readonly equatorLayer: THREE.Group;

  static async create(): Promise<SphereMesh> {
    await waitForEditorialFonts();
    return new SphereMesh();
  }

  private constructor() {
    this.wireLayer = new THREE.Group();
    this.wireLayer.add(frostedVellumShell(), lines(sphereWireSegments(), COLORS.tealDeep, 0.19, 2));

    this.equatorLayer = new THREE.Group();
    this.equatorLayer.add(phaseDisc(), lines(phaseTickSegments(), COLORS.tealDeep, 0.45, 4));

    this.group.add(
      groundContactShadow(),
      this.wireLayer,
      this.equatorLayer,
      lines(axisSegments(), COLORS.tealPale, 0.85, 3),
      lines(tickSegments(), COLORS.tealDeep, 0.6, 4),
    );

    // Cardinal pole anchors + invisible generous hit targets for click/hover inspection.
    const dotGeo = new THREE.SphereGeometry(0.028, 16, 16);
    const hitGeo = new THREE.SphereGeometry(0.14, 12, 12);
    for (const pole of CARDINAL_POLES) {
      const world = blochToWorld(pole.bloch);

      const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: COLORS.espresso }));
      dot.position.set(...world);
      dot.renderOrder = 6;
      this.poleDots.set(pole.id, dot);
      this.group.add(dot);

      const hit = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      hit.position.set(...world);
      hit.userData.pole = pole;
      this.poleHitTargets.push(hit);
      this.group.add(hit);
    }

    for (const { text, at } of BASIS_LABELS) {
      const sprite = label(text, 1, COLORS.espresso, FONTS.mono, "400");
      sprite.position.set(...blochToWorld(at));
      this.group.add(sprite);
    }

    for (const { text, at } of AXIS_LABELS) {
      const sprite = label(text, 0.72, COLORS.tealPale, SANS_FONT, "600");
      sprite.position.set(...blochToWorld(at));
      this.group.add(sprite);
    }
  }

  /** Highlight the hovered cardinal pole dot in violet. */
  setHoveredPole(poleId: string | null): void {
    for (const [id, dot] of this.poleDots) {
      const active = id === poleId;
      (dot.material as THREE.MeshBasicMaterial).color.set(active ? COLORS.violet : COLORS.espresso);
      dot.scale.setScalar(active ? 1.55 : 1);
    }
  }

  setWireframeVisible(visible: boolean): void {
    this.wireLayer.visible = visible;
  }

  setEquatorVisible(visible: boolean): void {
    this.equatorLayer.visible = visible;
  }
}

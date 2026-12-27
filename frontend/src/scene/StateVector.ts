import * as THREE from "three";
import type { Vec3 } from "../math/quantum";
import { blochToWorld } from "./coords";
import { wedgeFan, wedgeIndices } from "./geometry";
import { COLORS } from "./theme";

const UP = new THREE.Vector3(0, 1, 0);
const HEAD_LENGTH = 0.13;
const HEAD_RADIUS = 0.036;
const SHAFT_RADIUS = 0.0135;
const MIN_LENGTH = 0.02;

const TRAIL_CAPACITY = 52;
const TRAIL_MIN_STEP = 0.012;
const PREVIEW_SEGMENTS = 36;
const RIPPLE_DURATION = 0.68;

function dynamicLine(material: THREE.LineBasicMaterial, positions: Float32Array) {
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", attribute);
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  return { line, attribute };
}

function fillWorldPositions(target: Float32Array, points: readonly Vec3[], yOffset = 0): void {
  for (let i = 0; i < points.length; i++) {
    const [x, y, z] = blochToWorld(points[i]);
    target[i * 3] = x;
    target[i * 3 + 1] = y + yOffset;
    target[i * 3 + 2] = z;
  }
}

function createUncertaintyHalo(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(COLORS.violet) },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float facing = clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0);
        float cloud = pow(facing, 1.5) * 0.34 + pow(1.0 - facing, 2.2) * 0.16;
        gl_FragColor = vec4(uColor, cloud * uIntensity);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), material);
  mesh.visible = false;
  mesh.renderOrder = 7;
  return mesh;
}

/**
 * The moving optical instrument:
 * - Precision machined needle + softly luminous spherical tip
 * - Equatorial projection drop-line, radial shadow, footprint, phase wedge
 * - Fading phase ribbon/line trail
 * - Ghost-trajectory geodesic gate preview arc
 * - Live decoherence uncertainty halo (for mixed states r < 0.99)
 * - Measurement collapse harmonic wave ripple along Z
 */
export class StateVector {
  readonly group = new THREE.Group();
  private readonly needle = new THREE.Group();
  private readonly shaft: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly tipCore: THREE.Mesh;
  private readonly tipHalo: THREE.Mesh;

  private readonly shadow: THREE.Line;
  private readonly shadowAttribute: THREE.BufferAttribute;
  private readonly shadowPositions = new Float32Array(6);
  private readonly projection: THREE.Line;
  private readonly projectionAttribute: THREE.BufferAttribute;
  private readonly projectionPositions = new Float32Array(6);
  private readonly footprint: THREE.Mesh;
  private readonly wedge: THREE.Mesh;
  private readonly wedgeAttribute: THREE.BufferAttribute;
  private readonly wedgePositions = new Float32Array(wedgeFan(0).length * 3);
  private readonly direction = new THREE.Vector3();
  private readonly projectionGroup = new THREE.Group();

  // Fading trail
  private readonly trailLine: THREE.Line;
  private readonly trailPositions = new Float32Array(TRAIL_CAPACITY * 3);
  private readonly trailProgress = new Float32Array(TRAIL_CAPACITY);
  private readonly trailPosAttr: THREE.BufferAttribute;
  private readonly trailProgAttr: THREE.BufferAttribute;
  private readonly trailPoints: [number, number, number][] = [];
  private trailVisible = true;

  // Ghost-trajectory gate preview
  private readonly previewGroup = new THREE.Group();
  private readonly previewLine: THREE.Line;
  private readonly previewPositions = new Float32Array((PREVIEW_SEGMENTS + 1) * 3);
  private readonly previewAttr: THREE.BufferAttribute;
  private readonly previewLanding: THREE.Mesh;
  private readonly previewRing: THREE.Mesh;
  private previewPhase = 0;

  // Decoherence uncertainty halo
  private readonly uncertaintyHalo: THREE.Mesh;

  // Measurement harmonic ripple rings
  private readonly rippleGroup = new THREE.Group();
  private readonly rippleOuter: THREE.Mesh;
  private readonly rippleInner: THREE.Mesh;
  private rippleElapsed = -1;
  private ripplePoleZ: 1 | -1 = 1;

  constructor() {
    const violet = new THREE.MeshBasicMaterial({ color: COLORS.violet });
    const violetDeep = new THREE.MeshBasicMaterial({ color: COLORS.violetDeep });

    // Precision tapered machined shaft + sleek cone + softly luminous spherical tip
    const shaftGeometry = new THREE.CylinderGeometry(0.68, 1, 1, 16);
    shaftGeometry.translate(0, 0.5, 0);
    const headGeometry = new THREE.ConeGeometry(1, 1, 24);
    headGeometry.translate(0, 0.5, 0);
    this.shaft = new THREE.Mesh(shaftGeometry, violet);
    this.head = new THREE.Mesh(headGeometry, violetDeep);

    this.tipCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 20, 20),
      new THREE.MeshBasicMaterial({ color: COLORS.violet }),
    );
    this.tipCore.renderOrder = 8;

    this.tipHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 20, 20),
      new THREE.MeshBasicMaterial({
        color: COLORS.violet,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    this.tipHalo.renderOrder = 7;

    this.needle.add(this.shaft, this.head, this.tipCore, this.tipHalo);

    // Equatorial drop-line, radial projection, footprint, phase wedge
    const dashed = new THREE.LineDashedMaterial({
      color: COLORS.violet,
      dashSize: 0.035,
      gapSize: 0.03,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    ({ line: this.shadow, attribute: this.shadowAttribute } = dynamicLine(
      dashed,
      this.shadowPositions,
    ));

    const soft = new THREE.LineBasicMaterial({
      color: COLORS.violetSoft,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    ({ line: this.projection, attribute: this.projectionAttribute } = dynamicLine(
      soft,
      this.projectionPositions,
    ));

    this.footprint = new THREE.Mesh(
      new THREE.CircleGeometry(0.03, 24),
      new THREE.MeshBasicMaterial({
        color: COLORS.violetSoft,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.footprint.rotation.x = -Math.PI / 2;

    const wedgeGeometry = new THREE.BufferGeometry();
    this.wedgeAttribute = new THREE.BufferAttribute(this.wedgePositions, 3);
    wedgeGeometry.setAttribute("position", this.wedgeAttribute);
    wedgeGeometry.setIndex(wedgeIndices());
    this.wedge = new THREE.Mesh(
      wedgeGeometry,
      new THREE.MeshBasicMaterial({
        color: COLORS.violetSoft,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.wedge.frustumCulled = false;
    this.projectionGroup.add(this.shadow, this.projection, this.footprint, this.wedge);

    // Fading ribbon/line trail
    const trailGeo = new THREE.BufferGeometry();
    this.trailPosAttr = new THREE.BufferAttribute(this.trailPositions, 3);
    this.trailProgAttr = new THREE.BufferAttribute(this.trailProgress, 1);
    trailGeo.setAttribute("position", this.trailPosAttr);
    trailGeo.setAttribute("aProgress", this.trailProgAttr);
    trailGeo.setDrawRange(0, 0);
    const trailMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(COLORS.violet) },
      },
      vertexShader: `
        attribute float aProgress;
        varying float vProgress;
        void main() {
          vProgress = aProgress;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vProgress;
        void main() {
          float alpha = pow(clamp(vProgress, 0.0, 1.0), 1.8) * 0.62;
          gl_FragColor = vec4(uColor, alpha);
          #include <colorspace_fragment>
        }
      `,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    this.trailLine.frustumCulled = false;
    this.trailLine.renderOrder = 6;

    // Ghost-trajectory geodesic gate preview
    const previewMat = new THREE.LineDashedMaterial({
      color: COLORS.violet,
      dashSize: 0.055,
      gapSize: 0.04,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    ({ line: this.previewLine, attribute: this.previewAttr } = dynamicLine(
      previewMat,
      this.previewPositions,
    ));
    this.previewLine.renderOrder = 8;

    this.previewLanding = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 18, 18),
      new THREE.MeshBasicMaterial({
        color: COLORS.violet,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.previewLanding.renderOrder = 8;

    this.previewRing = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 18, 18),
      new THREE.MeshBasicMaterial({
        color: COLORS.violet,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    this.previewRing.renderOrder = 7;

    this.previewGroup.add(this.previewLine, this.previewLanding, this.previewRing);
    this.previewGroup.visible = false;

    // Live decoherence uncertainty halo
    this.uncertaintyHalo = createUncertaintyHalo();

    // Measurement harmonic wave ripple rings
    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 56);
    this.rippleOuter = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: COLORS.violet,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.rippleOuter.rotation.x = -Math.PI / 2;
    this.rippleOuter.renderOrder = 9;

    this.rippleInner = new THREE.Mesh(
      ringGeo.clone(),
      new THREE.MeshBasicMaterial({
        color: COLORS.parchment,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.rippleInner.rotation.x = -Math.PI / 2;
    this.rippleInner.renderOrder = 9;

    this.rippleGroup.add(this.rippleOuter, this.rippleInner);
    this.rippleGroup.visible = false;

    this.group.add(
      this.needle,
      this.projectionGroup,
      this.trailLine,
      this.previewGroup,
      this.uncertaintyHalo,
      this.rippleGroup,
    );
  }

  get hasActiveEffects(): boolean {
    return this.rippleElapsed >= 0 || this.previewGroup.visible;
  }

  setProjectionVisible(visible: boolean): void {
    this.projectionGroup.visible = visible;
  }

  setTrailVisible(visible: boolean): void {
    this.trailVisible = visible;
    this.trailLine.visible = visible && this.trailPoints.length >= 2;
  }

  clearTrail(): void {
    this.trailPoints.length = 0;
    this.trailLine.geometry.setDrawRange(0, 0);
    this.trailLine.visible = false;
  }

  /** Render a smooth dashed geodesic preview arc from the current Bloch vector to the post-gate target. */
  setGatePreview(from: Vec3, to: Vec3): void {
    const rFrom = Math.hypot(...from);
    const rTo = Math.hypot(...to);
    if (rFrom < MIN_LENGTH || rTo < MIN_LENGTH) {
      this.clearGatePreview();
      return;
    }

    const u0 = new THREE.Vector3(...from).divideScalar(rFrom);
    const u1 = new THREE.Vector3(...to).divideScalar(rTo);
    const dot = Math.max(-1, Math.min(1, u0.dot(u1)));

    // If the gate leaves this state unchanged (eigenstate), show a subtle pulse ring at the tip.
    if (dot > 0.9995 && Math.abs(rFrom - rTo) < 0.01) {
      this.previewLine.visible = false;
      const [wx, wy, wz] = blochToWorld(to);
      this.previewLanding.position.set(wx, wy, wz);
      this.previewRing.position.set(wx, wy, wz);
      this.previewGroup.visible = true;
      return;
    }

    this.previewLine.visible = true;
    const omega = Math.acos(dot);
    // Pick a clean orthogonal axis if antipodal (e.g. X gate on |0> -> |1>)
    const fallbackAxis =
      Math.abs(u0.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const ortho = new THREE.Vector3().crossVectors(u0, fallbackAxis).normalize();

    const tmp = new THREE.Vector3();
    for (let i = 0; i <= PREVIEW_SEGMENTS; i++) {
      const t = i / PREVIEW_SEGMENTS;
      const r = rFrom + (rTo - rFrom) * t;
      if (dot < -0.999) {
        // Great-circle semicircle via ortho
        const ang = t * Math.PI;
        tmp.copy(u0).multiplyScalar(Math.cos(ang)).addScaledVector(ortho, Math.sin(ang));
      } else {
        const sinO = Math.sin(omega);
        const w0 = Math.sin((1 - t) * omega) / sinO;
        const w1 = Math.sin(t * omega) / sinO;
        tmp.copy(u0).multiplyScalar(w0).addScaledVector(u1, w1).normalize();
      }
      const [wx, wy, wz] = blochToWorld([tmp.x * r, tmp.y * r, tmp.z * r]);
      this.previewPositions[i * 3] = wx;
      this.previewPositions[i * 3 + 1] = wy;
      this.previewPositions[i * 3 + 2] = wz;
    }

    this.previewAttr.needsUpdate = true;
    this.previewLine.computeLineDistances();

    const [tx, ty, tz] = blochToWorld(to);
    this.previewLanding.position.set(tx, ty, tz);
    this.previewRing.position.set(tx, ty, tz);
    this.previewGroup.visible = true;
  }

  clearGatePreview(): void {
    this.previewGroup.visible = false;
  }

  /** Trigger a crisp expanding harmonic wave ripple along the Z-axis on measurement collapse. */
  triggerMeasureRipple(poleZ: 1 | -1): void {
    this.ripplePoleZ = poleZ;
    this.rippleElapsed = 0;
    this.rippleGroup.visible = true;
  }

  /** Advance continuous optical effects (measurement ripple, preview landing pulse). */
  stepEffects(dt: number): boolean {
    let active = false;

    if (this.previewGroup.visible) {
      this.previewPhase += dt * 4.5;
      const pulse = 1 + Math.sin(this.previewPhase) * 0.24;
      this.previewRing.scale.setScalar(pulse);
      active = true;
    }

    if (this.rippleElapsed >= 0) {
      this.rippleElapsed += dt;
      const t = Math.min(1, this.rippleElapsed / RIPPLE_DURATION);
      const eased = 1 - Math.pow(1 - t, 3);
      // Travel smoothly along world Y (= Bloch Z) toward the collapsed pole
      const yPos = this.ripplePoleZ * (0.18 + eased * 0.84);
      const outerRadius = 0.08 + eased * 0.56;
      const innerRadius = 0.05 + Math.pow(eased, 1.35) * 0.38;
      const fade = (1 - t) * (1 - t);

      this.rippleOuter.position.y = yPos;
      this.rippleOuter.scale.setScalar(outerRadius);
      (this.rippleOuter.material as THREE.MeshBasicMaterial).opacity = fade * 0.65;

      this.rippleInner.position.y = yPos * 0.82;
      this.rippleInner.scale.setScalar(innerRadius);
      (this.rippleInner.material as THREE.MeshBasicMaterial).opacity = fade * 0.45;

      if (t >= 1) {
        this.rippleElapsed = -1;
        this.rippleGroup.visible = false;
      } else {
        active = true;
      }
    }

    return active;
  }

  /** Reposition everything for a Bloch vector (length <= 1) and phase angle phi in radians. */
  update(bloch: Vec3, phi: number): void {
    const [bx, by, bz] = bloch;
    const length = Math.hypot(bx, by, bz);

    this.needle.visible = length > MIN_LENGTH;
    const [wx, wy, wz] = blochToWorld(bloch);

    if (this.needle.visible) {
      this.direction.set(wx, wy, wz).normalize();
      this.needle.quaternion.setFromUnitVectors(UP, this.direction);

      const head = Math.min(HEAD_LENGTH, length * 0.42);
      const shaft = Math.max(0, length - head);
      this.shaft.scale.set(SHAFT_RADIUS, shaft, SHAFT_RADIUS);
      this.head.scale.set(HEAD_RADIUS, head, HEAD_RADIUS);
      this.head.position.set(0, shaft, 0);
      this.tipCore.position.set(0, length, 0);
      this.tipHalo.position.set(0, length, 0);

      this.pushTrailSample(wx, wy, wz);
    }

    // Live decoherence uncertainty halo when vector shrinks inside the sphere
    const mixedAmount = Math.max(0, 1 - length);
    if (mixedAmount > 0.015) {
      this.uncertaintyHalo.visible = true;
      this.uncertaintyHalo.position.set(wx, wy, wz);
      const haloRadius = 0.075 + mixedAmount * 0.28;
      this.uncertaintyHalo.scale.setScalar(haloRadius);
      const mat = this.uncertaintyHalo.material as THREE.ShaderMaterial;
      mat.uniforms.uIntensity.value = Math.min(1, mixedAmount * 1.45);
    } else {
      this.uncertaintyHalo.visible = false;
    }

    const foot: Vec3 = [bx, by, 0];
    const horizontal = Math.hypot(bx, by);

    this.shadow.visible = Math.abs(bz) > 0.02 && horizontal > 0.02;
    if (this.shadow.visible) {
      fillWorldPositions(this.shadowPositions, [bloch, foot]);
      this.shadowAttribute.needsUpdate = true;
      this.shadow.computeLineDistances();
    }

    this.projection.visible = horizontal > 0.02;
    this.footprint.visible = horizontal > 0.02;
    if (this.projection.visible) {
      fillWorldPositions(this.projectionPositions, [[0, 0, 0], foot], 0.002);
      this.projectionAttribute.needsUpdate = true;
      const [fx, fy, fz] = blochToWorld(foot);
      this.footprint.position.set(fx, fy + 0.003, fz);
    }

    this.wedge.visible = horizontal > 0.02;
    if (this.wedge.visible) {
      fillWorldPositions(this.wedgePositions, wedgeFan(phi), 0.001);
      this.wedgeAttribute.needsUpdate = true;
    }
  }

  private pushTrailSample(wx: number, wy: number, wz: number): void {
    const last = this.trailPoints[this.trailPoints.length - 1];
    if (last) {
      const dist = Math.hypot(wx - last[0], wy - last[1], wz - last[2]);
      if (dist < TRAIL_MIN_STEP) return;
    }
    this.trailPoints.push([wx, wy, wz]);
    if (this.trailPoints.length > TRAIL_CAPACITY) {
      this.trailPoints.shift();
    }
    const count = this.trailPoints.length;
    for (let i = 0; i < count; i++) {
      const p = this.trailPoints[i];
      this.trailPositions[i * 3] = p[0];
      this.trailPositions[i * 3 + 1] = p[1];
      this.trailPositions[i * 3 + 2] = p[2];
      this.trailProgress[i] = count > 1 ? i / (count - 1) : 1;
    }
    this.trailPosAttr.needsUpdate = true;
    this.trailProgAttr.needsUpdate = true;
    this.trailLine.geometry.setDrawRange(0, count);
    this.trailLine.visible = this.trailVisible && count >= 2;
  }
}

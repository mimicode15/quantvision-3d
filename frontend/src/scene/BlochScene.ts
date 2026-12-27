import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Vec3 } from "../math/quantum";
import { FrameStats } from "../perf/FrameStats";
import { timed } from "../perf/marks";
import { QualityGovernor } from "../perf/QualityGovernor";
import { RenderGate } from "../perf/RenderGate";
import { StateAnimator } from "./animator";
import { GhostVector } from "./GhostVector";
import { SphereMesh, type CardinalPole } from "./SphereMesh";
import { StateVector } from "./StateVector";

const NORMAL_OMEGA = 14; // spring stiffness: the needle settles in about 0.3 s
const REDUCED_MOTION_OMEGA = 60; // nearly instant for people who ask for less motion
const CAMERA_TRANSITION_MS = 420;

export type CameraPreset = "isometric" | "top" | "front" | "side";

export interface SceneLayers {
  wireframe: boolean;
  equator: boolean;
  projection: boolean;
  ghost: boolean;
  trail: boolean;
}

const CAMERA_PRESET_POSITIONS: Record<CameraPreset, readonly [number, number, number]> = {
  isometric: [4.25, 1.98, 2.46],
  top: [0.01, 5.1, 0.28],
  front: [0.01, 0.35, 5.1],
  side: [5.1, 0.35, 0.01],
};

function disposeTree(root: THREE.Object3D): void {
  root.traverse((object: THREE.Object3D) => {
    const item = object as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    item.geometry?.dispose();
    const materials = Array.isArray(item.material) ? item.material : [item.material];
    for (const material of materials) {
      if (!material) continue;
      (material as THREE.Material & { map?: THREE.Texture | null }).map?.dispose();
      material.dispose();
    }
  });
}

/** Owns the renderer, camera, controls, pole inspection, and animation loop. */
export class BlochScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  private readonly controls: OrbitControls;
  private readonly sphere: SphereMesh;
  private readonly vector = new StateVector();
  private readonly ghost = new GhostVector();
  private readonly ghostAnimator: StateAnimator;
  private ghostShown = false;
  private ghostLayerEnabled = true;
  private readonly animator: StateAnimator;
  private readonly resizeObserver: ResizeObserver;
  private readonly container: HTMLElement;
  private readonly motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private frameId = 0;
  private last = performance.now();
  private readonly gate = new RenderGate();
  private readonly governor = new QualityGovernor(Math.min(window.devicePixelRatio, 2));
  private contextLost = false;
  private contextListener: ((state: "lost" | "restored") => void) | null = null;
  private poleSelectListener: ((pole: CardinalPole) => void) | null = null;
  private tickCallback: ((dt: number) => void) | null = null;

  // Smooth camera preset transition state
  private cameraTween: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    startedAt: number;
  } | null = null;

  // Interactive 3D pole inspection (raycast hover + click)
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly tooltip: HTMLDivElement;
  private hoveredPole: CardinalPole | null = null;
  private downPos: { x: number; y: number } | null = null;

  /** Recent frame times, for the ?perf overlay. */
  readonly stats = new FrameStats();

  static async create(container: HTMLElement): Promise<BlochScene> {
    return new BlochScene(container, await SphereMesh.create());
  }

  private constructor(container: HTMLElement, sphere: SphereMesh) {
    this.container = container;
    this.sphere = sphere;
    this.animator = new StateAnimator(
      this.motionQuery.matches ? REDUCED_MOTION_OMEGA : NORMAL_OMEGA,
    );

    this.ghostAnimator = new StateAnimator(
      this.motionQuery.matches ? REDUCED_MOTION_OMEGA : NORMAL_OMEGA,
    );

    // alpha: true lets the cream page background and graph-paper grid show through
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(this.governor.pixelRatio);
    const canvas = this.renderer.domElement;
    canvas.className = "qv-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "3D Bloch sphere showing the qubit state");
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    container.appendChild(canvas);

    this.tooltip = document.createElement("div");
    this.tooltip.className = "qv-pole-tip";
    this.tooltip.hidden = true;
    this.tooltip.setAttribute("role", "status");
    this.tooltip.setAttribute("aria-live", "polite");
    container.appendChild(this.tooltip);

    this.scene.add(this.sphere.group, this.vector.group, this.ghost.group);

    // Camera looks at the sphere from the front-left and slightly above, like a textbook figure.
    this.camera.position.set(...CAMERA_PRESET_POSITIONS.isometric);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.7;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 9;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = Math.PI - 0.15;
    this.controls.target.set(0, 0, 0);

    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
    this.motionQuery.addEventListener("change", this.onMotionPreference);
    this.resize();
    this.frameId = requestAnimationFrame(this.frame);
  }

  get pixelRatio(): number {
    return this.governor.pixelRatio;
  }

  /** Called when the browser takes the graphics context away and when it gives it back. */
  onContextChange(listener: (state: "lost" | "restored") => void): void {
    this.contextListener = listener;
  }

  /** Called when the user clicks one of the 6 cardinal poles directly on the 3D sphere. */
  onPoleSelect(listener: (pole: CardinalPole) => void): void {
    this.poleSelectListener = listener;
  }

  /** Register a per-frame simulation callback (e.g. Larmor precession playback) inside the single RAF loop. */
  setTickCallback(cb: ((dt: number) => void) | null): void {
    this.tickCallback = cb;
    if (cb) this.gate.invalidate();
  }

  /** Smoothly orbit the camera to a preset vantage point. */
  setCameraPreset(preset: CameraPreset): void {
    const target = new THREE.Vector3(...CAMERA_PRESET_POSITIONS[preset]);
    if (this.motionQuery.matches) {
      this.camera.position.copy(target);
      this.controls.update();
      this.cameraTween = null;
      this.gate.invalidate();
      return;
    }
    this.cameraTween = {
      from: this.camera.position.clone(),
      to: target,
      startedAt: performance.now(),
    };
    this.gate.invalidate();
  }

  /** Toggle 3D visual helper layers without recreating geometries. */
  setLayers(layers: Partial<SceneLayers>): void {
    if (layers.wireframe !== undefined) this.sphere.setWireframeVisible(layers.wireframe);
    if (layers.equator !== undefined) this.sphere.setEquatorVisible(layers.equator);
    if (layers.projection !== undefined) this.vector.setProjectionVisible(layers.projection);
    if (layers.ghost !== undefined) this.ghostLayerEnabled = layers.ghost;
    if (layers.trail !== undefined) this.vector.setTrailVisible(layers.trail);
    this.gate.invalidate();
  }

  /** Preview the geodesic trajectory of a hovered quantum gate on the sphere. */
  setGatePreview(from: Vec3, to: Vec3): void {
    this.vector.setGatePreview(from, to);
    this.gate.invalidate();
  }

  /** Hide any active gate trajectory preview. */
  clearGatePreview(): void {
    this.vector.clearGatePreview();
    this.gate.invalidate();
  }

  /** Animate a harmonic wave ripple along Z on measurement collapse. */
  triggerMeasureRipple(poleZ: 1 | -1): void {
    this.vector.triggerMeasureRipple(poleZ);
    this.gate.invalidate();
  }

  /** Clear the fading phase trail (e.g. on reset). */
  clearTrail(): void {
    this.vector.clearTrail();
    this.gate.invalidate();
  }

  /** Animate the needle to a new Bloch vector (x, y, z). Length < 1 means a mixed state. */
  setTarget(v: Vec3): void {
    this.animator.setTarget(v);
    this.gate.invalidate();
  }

  /** Faint marker for the noise-free state. null hides it. */
  setGhost(v: Vec3 | null): void {
    if (v && !this.ghostShown) this.ghostAnimator.snapTo(v);
    else if (v) this.ghostAnimator.setTarget(v);
    this.ghostShown = v !== null;
    this.gate.invalidate();
  }

  /** Jump straight to a Bloch vector without animating. */
  snapTo(v: Vec3): void {
    this.animator.snapTo(v);
    this.gate.invalidate();
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    this.motionQuery.removeEventListener("change", this.onMotionPreference);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.onContextLost);
    canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    canvas.removeEventListener("pointermove", this.onPointerMove);
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.controls.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.tooltip.remove();
  }

  private pickPole(event: PointerEvent): CardinalPole | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.sphere.poleHitTargets, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.pole as CardinalPole | undefined) ?? null;
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const pole = this.pickPole(event);
    if (pole?.id !== this.hoveredPole?.id) {
      this.hoveredPole = pole;
      this.sphere.setHoveredPole(pole?.id ?? null);
      this.renderer.domElement.style.cursor = pole ? "pointer" : "";
      this.gate.invalidate();
    }
    if (!pole) {
      this.tooltip.hidden = true;
      return;
    }
    const rect = this.container.getBoundingClientRect();
    const x = Math.min(rect.width - 210, Math.max(12, event.clientX - rect.left + 14));
    const y = Math.min(rect.height - 86, Math.max(12, event.clientY - rect.top - 12));
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
    const [bx, by, bz] = pole.bloch;
    this.tooltip.innerHTML =
      `<div class="qv-pole-tip__head"><strong>${pole.ket}</strong><span>${pole.name}</span></div>` +
      `<div class="qv-pole-tip__meta">θ=${pole.thetaDeg}° · φ=${pole.phiDeg}° · r=(${bx}, ${by}, ${bz})</div>` +
      `<div class="qv-pole-tip__meta">P(|0⟩)=${pole.p0.toFixed(2)} · P(|1⟩)=${pole.p1.toFixed(2)} · Click to snap</div>`;
    this.tooltip.hidden = false;
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.downPos = { x: event.clientX, y: event.clientY };
    this.cameraTween = null; // user took manual control of orbit
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.downPos) return;
    const dist = Math.hypot(event.clientX - this.downPos.x, event.clientY - this.downPos.y);
    this.downPos = null;
    if (dist > 6) return; // orbit drag, not a click
    const pole = this.pickPole(event);
    if (pole) this.poleSelectListener?.(pole);
  };

  private readonly onPointerLeave = (): void => {
    if (this.hoveredPole) {
      this.hoveredPole = null;
      this.sphere.setHoveredPole(null);
      this.renderer.domElement.style.cursor = "";
      this.gate.invalidate();
    }
    this.tooltip.hidden = true;
  };

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault(); // without this the browser never tries to restore it
    this.contextLost = true;
    this.contextListener?.("lost");
  };

  private readonly onContextRestored = (): void => {
    this.contextLost = false;
    this.gate.invalidate();
    this.contextListener?.("restored");
  };

  private readonly onMotionPreference = (): void => {
    const omega = this.motionQuery.matches ? REDUCED_MOTION_OMEGA : NORMAL_OMEGA;
    this.animator.setOmega(omega);
    this.ghostAnimator.setOmega(omega);
  };

  private readonly resize = (): void => {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false); // clears the canvas, so draw again
    this.gate.invalidate();
    this.camera.aspect = width / height;
    // On narrow screens pull back so the whole sphere and its labels still fit.
    this.camera.zoom = Math.min(1, this.camera.aspect);
    this.camera.updateProjectionMatrix();
  };

  private readonly frame = (now: number): void => {
    const elapsed = now - this.last;
    const dt = Math.min(elapsed / 1000, 0.05);
    this.last = now;
    // a long gap means the tab was in the background, which says nothing about speed
    if (elapsed < 250) this.stats.add(elapsed);

    if (this.tickCallback) {
      this.tickCallback(dt);
    }

    const moving = timed("update", () => {
      let tweening = false;
      if (this.cameraTween) {
        const raw = Math.min(1, (now - this.cameraTween.startedAt) / CAMERA_TRANSITION_MS);
        const eased = 1 - Math.pow(1 - raw, 3); // cubic ease-out
        this.camera.position.lerpVectors(this.cameraTween.from, this.cameraTween.to, eased);
        if (raw >= 1) this.cameraTween = null;
        else tweening = true;
      }

      this.animator.step(dt);
      this.ghostAnimator.step(dt);
      this.vector.update(this.animator.bloch, this.animator.phi);
      const effectsActive = this.vector.stepEffects(dt);
      const showGhost = this.ghostShown && this.ghostLayerEnabled;
      this.ghost.update(showGhost ? this.ghostAnimator.bloch : null);
      const orbiting = this.controls.update();
      const ghostMoving = showGhost && !this.ghostAnimator.settled;
      return (
        orbiting ||
        tweening ||
        !this.animator.settled ||
        ghostMoving ||
        effectsActive ||
        this.tickCallback !== null
      );
    });

    // Nothing moved: skip the draw and leave the GPU to the hand tracker.
    if (!this.contextLost && this.gate.shouldRender(moving)) {
      timed("render", () => this.renderer.render(this.scene, this.camera));
    }

    if (moving && this.stats.count >= 30) {
      const ratio = this.governor.update(now, this.stats.fps);
      if (ratio !== null) {
        this.renderer.setPixelRatio(ratio);
        this.stats.reset();
        this.resize();
      }
    } else {
      this.governor.idle();
    }
    this.frameId = requestAnimationFrame(this.frame);
  };
}

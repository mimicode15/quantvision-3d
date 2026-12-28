import { checkAgainstServer, type CheckResult } from "./api/noise";
import type { ControlPulseTarget } from "./components/docs/StateChip";
import { ManualSliders, type GateName } from "./components/ManualSliders";
import { MathHUD } from "./components/MathHUD";
import { registerSphereDemoHandler } from "./components/QuantumTerm";
import { RealityCheck } from "./components/RealityCheck";
import { make } from "./dom";
import { evolveBloch, type Noise } from "./math/decoherence";
import {
  GATES,
  anglesFromState,
  applyGate,
  blochVector,
  normalize,
  oneState,
  purityFromBloch,
  stateFromAngles,
  zeroState,
  type Vec2,
  type Vec3,
} from "./math/quantum";
import type { CameraPreset, SceneLayers } from "./scene/BlochScene";
import type { CardinalPole } from "./scene/SphereMesh";

const DEG_TO_RAD = Math.PI / 180;
const BASE_PRECESSION_RAD_PER_SEC = Math.PI / 2; // 90 deg/sec at 1x speed

/** Live snapshot emitted at 60fps so the Field Guide drawer stays in sync with the 3D sphere. */
export interface AppStateSnapshot {
  theta: number;
  phi: number;
  bloch: Vec3;
  pureBloch: Vec3;
  purity: number;
  p0: number;
  p1: number;
  noise: Noise;
  mixed: boolean;
  note: string;
}

/** Live hand-tracking telemetry forwarded to the Field Guide's Hand Controls tab. */
export interface GestureTelemetry {
  active: boolean;
  kind: string;
  pinchRatio: number;
  palmHold: number;
}

/** What the UI needs from a 3D scene. BlochScene implements it; tests can pass a fake. */
export interface SceneLike {
  setTarget(v: Vec3): void;
  snapTo(v: Vec3): void;
  /** Optional: faint marker for the state without noise. */
  setGhost?(v: Vec3 | null): void;
  setCameraPreset?(preset: CameraPreset): void;
  setLayers?(layers: Partial<SceneLayers>): void;
  onPoleSelect?(listener: (pole: CardinalPole) => void): void;
  setTickCallback?(cb: ((dt: number) => void) | null): void;
  setGatePreview?(from: Vec3, to: Vec3): void;
  clearGatePreview?(): void;
  triggerMeasureRipple?(poleZ: 1 | -1): void;
  clearTrail?(): void;
}

export interface Layout {
  stage: HTMLElement;
  dock: HTMLElement;
  docsButton: HTMLButtonElement;
  walkthroughButton: HTMLButtonElement;
}

export function createLayout(root: HTMLElement): Layout {
  root.innerHTML = `
    <div class="qv-app">
      <header class="qv-header">
        <div>
          <h1 class="qv-title">QuantVision</h1>
          <p class="qv-subtitle">One qubit on the Bloch sphere</p>
        </div>
        <nav class="qv-nav" aria-label="Site">
          <a class="qv-btn qv-nav__link" href="#/">Home</a>
          <a class="qv-btn qv-nav__link" href="#/resources">Resources</a>
          <button class="qv-btn qv-nav__tour" type="button">Walkthrough</button>
          <button class="qv-btn qv-nav__docs" type="button" aria-haspopup="dialog">Field Guide</button>
        </nav>
      </header>
      <main class="qv-stage"></main>
      <aside class="qv-dock" aria-label="State and controls"></aside>
      <p class="qv-hint">Drag to orbit · scroll to zoom · click any pole to snap</p>
    </div>`;
  const stage = root.querySelector<HTMLElement>(".qv-stage");
  const dock = root.querySelector<HTMLElement>(".qv-dock");
  const docsButton = root.querySelector<HTMLButtonElement>(".qv-nav__docs");
  const walkthroughButton = root.querySelector<HTMLButtonElement>(".qv-nav__tour");
  if (!stage || !dock || !docsButton || !walkthroughButton) {
    throw new Error("layout failed to render");
  }
  return { stage, dock, docsButton, walkthroughButton };
}

interface PresetScenario {
  readonly id: string;
  readonly label: string;
  readonly thetaDeg: number;
  readonly phiDeg: number;
  readonly tUs: number;
  readonly summary: string;
}

const PRESET_SCENARIOS: readonly PresetScenario[] = [
  {
    id: "plus",
    label: "|+⟩ Superposition",
    thetaDeg: 90,
    phiDeg: 0,
    tUs: 0,
    summary: "Equal 50/50 Z-basis odds (θ=90°, φ=0°) with zero relative phase.",
  },
  {
    id: "plus-i",
    label: "|+i⟩ Phase State",
    thetaDeg: 90,
    phiDeg: 90,
    tUs: 0,
    summary: "Same 50/50 Z-basis odds as |+⟩, rotated +90° in relative phase φ.",
  },
  {
    id: "t-state",
    label: "T-Gate State",
    thetaDeg: 90,
    phiDeg: 45,
    tUs: 0,
    summary: "Hadamard then T (+45° phase): ready to interfere when another gate acts.",
  },
  {
    id: "decohere",
    label: "Decohering Qubit",
    thetaDeg: 90,
    phiDeg: 0,
    tUs: 60,
    summary: "After 60 µs of T1/T2 noise, the vector shrinks inside the sphere (Tr(ρ²) < 1).",
  },
];

const CAMERA_OPTIONS: readonly { id: CameraPreset; label: string }[] = [
  { id: "isometric", label: "Iso" },
  { id: "top", label: "Top Z" },
  { id: "front", label: "Front X" },
  { id: "side", label: "Side Y" },
];

const LAYER_OPTIONS: readonly { key: keyof SceneLayers; label: string }[] = [
  { key: "wireframe", label: "Wire" },
  { key: "equator", label: "Equator" },
  { key: "projection", label: "Proj" },
  { key: "trail", label: "Trail" },
  { key: "ghost", label: "Ghost" },
];

const SPEEDS = [0.25, 0.5, 1, 2] as const;

/** What the rest of the app (gestures, tests, docs, walkthrough) can do to the running UI. */
export interface AppHandle {
  getState: () => Vec2;
  /** Current polar and azimuth angles in radians. At a pole, phi is the last known azimuth. */
  getAngles: () => { theta: number; phi: number };
  /** Full live snapshot of qubit state, probabilities, purity, and noise. */
  getSnapshot: () => AppStateSnapshot;
  /** Subscribe to 60fps state changes; returns an unsubscribe function. */
  subscribe: (listener: (snap: AppStateSnapshot) => void) => () => void;
  /** Move the state to these angles, exactly as if the sliders had been dragged there. */
  steer: (theta: number, phi: number) => void;
  /** Load a preset or deep-linked state by degrees and optional elapsed noise time in µs. */
  loadPreset: (thetaDeg: number, phiDeg: number, tUs?: number, note?: string) => void;
  /** Apply a named single-qubit gate (X, Y, Z, H, S, T). */
  applyGateByName: (name: GateName) => void;
  /** Switch camera preset and sync the stage overlay pill. */
  setCameraPreset: (preset: CameraPreset) => void;
  /** Toggle a 3D scene visual layer and sync its stage button. */
  setLayer: (key: keyof SceneLayers, on: boolean) => void;
  /** Update T1/T2/t hardware noise parameters and sync RealityCheck. */
  setNoise: (next: Partial<Noise>) => void;
  /** Briefly flash a violet pulse highlight on the corresponding left-panel or stage control. */
  pulseControl: (target: ControlPulseTarget) => void;
  /** Stop timers so the page can be left (used by the router). */
  dispose: () => void;
  /** The Bloch vector on screen right now (shorter than 1 once noise has acted). */
  getShownBloch: () => Vec3;
  /** Collapse the state like the Measure button; `source` (e.g. "open palm") is shown after the result. */
  measureNow: (source?: string) => void;
}

/** Wires the controls to the scene. The quantum state itself lives here, computed by math/quantum. */
export function startApp(dock: HTMLElement, scene: SceneLike, stage?: HTMLElement): AppHandle {
  let state: Vec2 = zeroState();
  let phiMemory = 0; // azimuth is undefined at the poles, so remember the last real one
  const hud = new MathHUD();
  const noise = new RealityCheck({ onChange: () => show(lastNote) });
  let lastNote = "";
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  let checkId = 0;

  const listeners = new Set<(snap: AppStateSnapshot) => void>();

  // Live Larmor phase precession playback state
  let playing = false;
  let speed: (typeof SPEEDS)[number] = 1;
  let stageBar: HTMLElement | null = null;
  let playBtn: HTMLButtonElement | null = null;

  // Stage bar sync helpers
  const camButtons: HTMLButtonElement[] = [];
  let moveCamIndicator: ((target: HTMLButtonElement) => void) | null = null;
  const layerState: SceneLayers = {
    wireframe: true,
    equator: true,
    projection: true,
    trail: true,
    ghost: true,
  };
  const layerButtons = new Map<keyof SceneLayers, HTMLButtonElement>();

  // The prepared state is always pure. What you see is that state after noise.t of decay.
  const shownBloch = (): Vec3 => evolveBloch(blochVector(state), noise.current);

  const buildSnapshot = (note: string): AppStateSnapshot => {
    const pureBloch = blochVector(state);
    const bloch = evolveBloch(pureBloch, noise.current);
    const [theta] = anglesFromState(state);
    const mixed = noise.current.t > 0 && Math.hypot(...bloch) < 1 - 1e-9;
    const purity = purityFromBloch(bloch);
    return {
      theta,
      phi: phiMemory,
      bloch,
      pureBloch,
      purity,
      p0: (1 + bloch[2]) / 2,
      p1: (1 - bloch[2]) / 2,
      noise: { ...noise.current },
      mixed,
      note,
    };
  };

  const emitSnapshot = (note: string): void => {
    if (listeners.size === 0) return;
    const snap = buildSnapshot(note);
    for (const fn of listeners) fn(snap);
  };

  const show = (note: string): void => {
    lastNote = note;
    const bloch = shownBloch();
    const mixed = noise.current.t > 0 && Math.hypot(...bloch) < 1 - 1e-9;
    scene.setTarget(bloch);
    scene.setGhost?.(mixed ? blochVector(state) : null);
    if (mixed) hud.showMixed(bloch, note);
    else hud.show(state, note);
    noise.showPurity(purityFromBloch(bloch));
    scheduleCheck(bloch);
    emitSnapshot(note);
  };

  // Ask the backend the same question, a moment after the sliders stop moving.
  const scheduleCheck = (local: Vec3): void => {
    clearTimeout(checkTimer);
    const settings: Noise = noise.current;
    if (settings.t === 0) {
      checkId++;
      noise.showCheck(null);
      return;
    }
    const id = ++checkId;
    checkTimer = setTimeout(async () => {
      const [theta, phi] = anglesFromState(state);
      const result: CheckResult = await checkAgainstServer({ theta, phi, ...settings }, local);
      if (id === checkId) noise.showCheck(result);
    }, 300);
  };

  const stopPlayback = (): void => {
    if (!playing) return;
    playing = false;
    scene.setTickCallback?.(null);
    if (playBtn) {
      playBtn.textContent = "Play φ(t)";
      playBtn.setAttribute("aria-pressed", "false");
    }
  };

  const apply = (
    next: Vec2,
    options: { note?: string; syncSliders?: boolean; phi?: number } = {},
  ): void => {
    state = normalize(next);
    const [theta, phi] = anglesFromState(state);
    const atPole = Math.sin(theta) < 1e-6;
    if (options.phi !== undefined) phiMemory = options.phi;
    else if (!atPole) phiMemory = phi;
    show(options.note ?? "");
    if (options.syncSliders !== false) {
      tray.setAngles(theta, options.phi ?? (atPole ? null : phi));
    }
  };

  const collapse = (source?: string): void => {
    stopPlayback();
    // The odds come from what the noisy qubit looks like now; the result is a fresh pure state.
    const [, , z] = shownBloch();
    const outcome = Math.random() < (1 + z) / 2 ? 0 : 1;
    noise.rewind();
    scene.clearGatePreview?.();
    scene.triggerMeasureRipple?.(outcome === 0 ? 1 : -1);
    apply(outcome === 0 ? zeroState() : oneState(), {
      note: `Measured |${outcome}⟩${source ? ` (${source})` : ""}`,
    });
  };

  const loadPreset = (thetaDeg: number, phiDeg: number, tUs = 0, note?: string): void => {
    stopPlayback();
    const theta = Math.max(0, Math.min(180, thetaDeg)) * DEG_TO_RAD;
    const phi = (((phiDeg % 360) + 360) % 360) * DEG_TO_RAD;
    noise.setNoise({ t: Math.max(0, Math.min(300, tUs)) }, false);
    apply(stateFromAngles(theta, phi), {
      phi,
      note: note ?? `Loaded θ=${Math.round(thetaDeg)}°, φ=${Math.round(phiDeg)}°`,
    });
  };

  const applyGateByName = (name: GateName): void => {
    stopPlayback();
    apply(applyGate(GATES[name], state), { note: `Applied ${name}` });
  };

  const setCameraPreset = (preset: CameraPreset): void => {
    const idx = CAMERA_OPTIONS.findIndex((o) => o.id === preset);
    if (idx >= 0 && camButtons[idx]) {
      const target = camButtons[idx];
      for (const b of camButtons) {
        const active = b === target;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
      moveCamIndicator?.(target);
    }
    scene.setCameraPreset?.(preset);
  };

  const setLayer = (key: keyof SceneLayers, on: boolean): void => {
    layerState[key] = on;
    const btn = layerButtons.get(key);
    if (btn) {
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    }
    scene.setLayers?.({ [key]: on });
  };

  const setNoise = (next: Partial<Noise>): void => {
    noise.setNoise(next, true);
  };

  const pulseControl = (target: ControlPulseTarget): void => {
    let el: HTMLElement | null = null;
    if (target === "theta")
      el = dock.querySelector("#qv-theta")?.closest<HTMLElement>(".qv-row") ?? null;
    else if (target === "phi")
      el = dock.querySelector("#qv-phi")?.closest<HTMLElement>(".qv-row") ?? null;
    else if (target === "measure") el = dock.querySelector<HTMLElement>(".qv-btn--primary");
    else if (target === "noise") el = noise.element;
    else if (target === "camera") el = stageBar;
    else el = dock.querySelector<HTMLElement>(`[data-gate="${target}"]`);

    if (!el) return;
    el.classList.remove("qv-control-pulse");
    void el.offsetWidth;
    el.classList.add("qv-control-pulse");
    setTimeout(() => el?.classList.remove("qv-control-pulse"), 900);
  };

  // Wire 3D cardinal pole clicks directly to the qubit state
  scene.onPoleSelect?.((pole) => {
    loadPreset(pole.thetaDeg, pole.phiDeg, noise.current.t, `Snapped to ${pole.ket}`);
  });

  const tray = new ManualSliders({
    onAngles: (theta, phi) => {
      stopPlayback();
      apply(stateFromAngles(theta, phi), { syncSliders: false, phi });
    },
    onGate: (name) => applyGateByName(name),
    onReset: () => {
      stopPlayback();
      noise.rewind();
      scene.clearGatePreview?.();
      scene.clearTrail?.();
      apply(zeroState(), { note: "Reset to |0⟩" });
    },
    onMeasure: () => collapse(),
    onGateHover: (name) => {
      if (!name) {
        scene.clearGatePreview?.();
        return;
      }
      const current = shownBloch();
      if (name === "reset") {
        scene.setGatePreview?.(current, [0, 0, 1]);
        return;
      }
      const targetState = applyGate(GATES[name], state);
      const targetBloch = evolveBloch(blochVector(targetState), noise.current);
      scene.setGatePreview?.(current, targetBloch);
    },
  });

  // Build Sandbox Playback + Curated Presets Card
  const sandbox = make("section", "qv-card qv-sandbox");
  sandbox.setAttribute("aria-label", "Playback and preset scenarios");
  sandbox.dataset.tour = "playback";
  sandbox.append(make("h2", undefined, "Playback & presets"));

  const playRow = make("div", "qv-sandbox__controls");
  playBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Play φ(t)");
  playBtn.type = "button";
  playBtn.setAttribute("aria-pressed", "false");

  const startPlayback = (): void => {
    const [theta] = anglesFromState(state);
    // If at a pole, tilt to the equator so Larmor phase precession is clearly visible.
    if (Math.sin(theta) < 1e-3) {
      apply(stateFromAngles(Math.PI / 2, phiMemory), {
        phi: phiMemory,
        note: "Tilted to equator for phase precession",
      });
    }
    playing = true;
    if (playBtn) {
      playBtn.textContent = "Pause φ(t)";
      playBtn.setAttribute("aria-pressed", "true");
    }
    scene.setTickCallback?.((dt: number) => {
      const [curTheta] = anglesFromState(state);
      const nextPhi = (phiMemory + dt * BASE_PRECESSION_RAD_PER_SEC * speed) % (Math.PI * 2);
      phiMemory = nextPhi;
      state = stateFromAngles(curTheta, nextPhi);
      const bloch = shownBloch();
      const mixed = noise.current.t > 0 && Math.hypot(...bloch) < 1 - 1e-9;
      const tickNote = `Larmor precession (${speed}×)`;
      scene.snapTo(bloch);
      scene.setGhost?.(mixed ? blochVector(state) : null);
      if (mixed) hud.showMixed(bloch, tickNote);
      else hud.show(state, tickNote);
      tray.setAngles(curTheta, nextPhi);
      emitSnapshot(tickNote);
    });
  };

  playBtn.addEventListener("click", () => {
    if (playing) stopPlayback();
    else startPlayback();
  });

  const stepBtn = make("button", "qv-btn qv-btn--sm", "Step +15°");
  stepBtn.type = "button";
  stepBtn.addEventListener("click", () => {
    stopPlayback();
    const [theta] = anglesFromState(state);
    const activeTheta = Math.sin(theta) < 1e-3 ? Math.PI / 2 : theta;
    const nextPhi = (phiMemory + 15 * DEG_TO_RAD) % (Math.PI * 2);
    apply(stateFromAngles(activeTheta, nextPhi), {
      phi: nextPhi,
      note: `Stepped phase to ${Math.round((nextPhi * 180) / Math.PI)}°`,
    });
  });

  const speedGroup = make("div", "qv-speed");
  speedGroup.setAttribute("role", "group");
  speedGroup.setAttribute("aria-label", "Precession speed");
  const speedButtons: HTMLButtonElement[] = [];
  for (const s of SPEEDS) {
    const b = make("button", "qv-speed__btn", `${s}×`);
    b.type = "button";
    b.classList.toggle("is-active", s === speed);
    b.setAttribute("aria-pressed", String(s === speed));
    b.addEventListener("click", () => {
      speed = s;
      for (const btn of speedButtons) {
        const active = btn === b;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      }
    });
    speedButtons.push(b);
    speedGroup.append(b);
  }

  playRow.append(playBtn, stepBtn, speedGroup);

  const presetGrid = make("div", "qv-presets");
  const presetDesc = make(
    "p",
    "qv-presets__desc",
    "Pick a scenario below or click any cardinal pole on the 3D sphere.",
  );
  const presetButtons: HTMLButtonElement[] = [];
  for (const preset of PRESET_SCENARIOS) {
    const btn = make("button", "qv-preset-btn", preset.label);
    btn.type = "button";
    btn.addEventListener("click", () => {
      for (const b of presetButtons) b.classList.toggle("is-active", b === btn);
      presetDesc.textContent = preset.summary;
      loadPreset(preset.thetaDeg, preset.phiDeg, preset.tUs, `Preset: ${preset.label}`);
    });
    presetButtons.push(btn);
    presetGrid.append(btn);
  }

  sandbox.append(playRow, presetGrid, presetDesc);

  // Build Stage Overlay Bar (Camera Presets with sliding editorial pill + Visual Layer Toggles)
  if (stage) {
    stageBar = make("div", "qv-stagebar");
    stageBar.dataset.tour = "stagebar";
    stageBar.setAttribute("aria-label", "Camera and scene layers");

    const camWrap = make("div", "qv-pillbar");
    camWrap.setAttribute("role", "group");
    camWrap.setAttribute("aria-label", "Camera presets");
    const indicator = make("span", "qv-pillbar__indicator");
    indicator.setAttribute("aria-hidden", "true");
    camWrap.append(indicator);

    moveCamIndicator = (target: HTMLButtonElement): void => {
      indicator.style.width = `${target.offsetWidth}px`;
      indicator.style.transform = `translateX(${target.offsetLeft}px)`;
    };

    CAMERA_OPTIONS.forEach((opt, idx) => {
      const btn = make("button", "qv-pillbar__btn", opt.label);
      btn.type = "button";
      btn.classList.toggle("is-active", idx === 0);
      btn.setAttribute("aria-pressed", String(idx === 0));
      btn.addEventListener("click", () => setCameraPreset(opt.id));
      camButtons.push(btn);
      camWrap.append(btn);
    });

    const layerWrap = make("div", "qv-layers");
    layerWrap.setAttribute("role", "group");
    layerWrap.setAttribute("aria-label", "Visual layer toggles");
    for (const opt of LAYER_OPTIONS) {
      const btn = make("button", "qv-layer-btn is-active", opt.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", "true");
      btn.addEventListener("click", () => setLayer(opt.key, !layerState[opt.key]));
      layerButtons.set(opt.key, btn);
      layerWrap.append(btn);
    }

    stageBar.append(camWrap, layerWrap);
    stage.append(stageBar);
    requestAnimationFrame(() => {
      if (camButtons[0]) moveCamIndicator?.(camButtons[0]);
    });
  }

  registerSphereDemoHandler((demo) => {
    loadPreset(demo.thetaDeg, demo.phiDeg, demo.tUs ?? 0, `Demo: ${demo.label}`);
  });

  // Tag dock cards for the EconLearn-style spotlight walkthrough
  hud.element.dataset.tour = "state";
  tray.element.dataset.tour = "controls";
  noise.element.dataset.tour = "reality";

  dock.append(hud.element, tray.element, sandbox, noise.element);
  scene.snapTo(blochVector(state));
  show("");
  tray.setAngles(0, 0);

  return {
    getState: () => state,
    getAngles: () => {
      const [theta] = anglesFromState(state);
      return { theta, phi: phiMemory };
    },
    getSnapshot: () => buildSnapshot(lastNote),
    subscribe: (listener) => {
      listeners.add(listener);
      listener(buildSnapshot(lastNote));
      return () => {
        listeners.delete(listener);
      };
    },
    steer: (theta, phi) => {
      stopPlayback();
      apply(stateFromAngles(theta, phi), { note: "Steering with your hand", phi });
    },
    loadPreset,
    applyGateByName,
    setCameraPreset,
    setLayer,
    setNoise,
    pulseControl,
    dispose: () => {
      listeners.clear();
      registerSphereDemoHandler(null);
      stopPlayback();
      clearTimeout(checkTimer);
      checkId++;
      noise.rewind();
      stageBar?.remove();
    },
    getShownBloch: shownBloch,
    measureNow: (source) => collapse(source),
  };
}

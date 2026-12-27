import { checkAgainstServer, type CheckResult } from "./api/noise";
import { ManualSliders } from "./components/ManualSliders";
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
  if (!stage || !dock || !docsButton) throw new Error("layout failed to render");
  return { stage, dock, docsButton };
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

/** What the rest of the app (gestures, tests, docs) can do to the running UI. */
export interface AppHandle {
  getState: () => Vec2;
  /** Current polar and azimuth angles in radians. At a pole, phi is the last known azimuth. */
  getAngles: () => { theta: number; phi: number };
  /** Move the state to these angles, exactly as if the sliders had been dragged there. */
  steer: (theta: number, phi: number) => void;
  /** Load a preset or deep-linked state by degrees and optional elapsed noise time in µs. */
  loadPreset: (thetaDeg: number, phiDeg: number, tUs?: number, note?: string) => void;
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

  // Live Larmor phase precession playback state
  let playing = false;
  let speed: (typeof SPEEDS)[number] = 1;
  let stageBar: HTMLElement | null = null;
  let playBtn: HTMLButtonElement | null = null;

  // The prepared state is always pure. What you see is that state after noise.t of decay.
  const shownBloch = (): Vec3 => evolveBloch(blochVector(state), noise.current);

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

  // Wire 3D cardinal pole clicks directly to the qubit state
  scene.onPoleSelect?.((pole) => {
    loadPreset(pole.thetaDeg, pole.phiDeg, noise.current.t, `Snapped to ${pole.ket}`);
  });

  const tray = new ManualSliders({
    onAngles: (theta, phi) => {
      stopPlayback();
      apply(stateFromAngles(theta, phi), { syncSliders: false, phi });
    },
    onGate: (name) => {
      stopPlayback();
      apply(applyGate(GATES[name], state), { note: `Applied ${name}` });
    },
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
      scene.snapTo(bloch);
      scene.setGhost?.(mixed ? blochVector(state) : null);
      if (mixed) hud.showMixed(bloch, `Larmor precession (${speed}×)`);
      else hud.show(state, `Larmor precession (${speed}×)`);
      tray.setAngles(curTheta, nextPhi);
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
    stageBar.setAttribute("aria-label", "Camera and scene layers");

    const camWrap = make("div", "qv-pillbar");
    camWrap.setAttribute("role", "group");
    camWrap.setAttribute("aria-label", "Camera presets");
    const indicator = make("span", "qv-pillbar__indicator");
    indicator.setAttribute("aria-hidden", "true");
    camWrap.append(indicator);

    const camButtons: HTMLButtonElement[] = [];
    const moveIndicator = (target: HTMLButtonElement): void => {
      indicator.style.width = `${target.offsetWidth}px`;
      indicator.style.transform = `translateX(${target.offsetLeft}px)`;
    };

    CAMERA_OPTIONS.forEach((opt, idx) => {
      const btn = make("button", "qv-pillbar__btn", opt.label);
      btn.type = "button";
      btn.classList.toggle("is-active", idx === 0);
      btn.setAttribute("aria-pressed", String(idx === 0));
      btn.addEventListener("click", () => {
        for (const b of camButtons) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        }
        moveIndicator(btn);
        scene.setCameraPreset?.(opt.id);
      });
      camButtons.push(btn);
      camWrap.append(btn);
    });

    const layerState: SceneLayers = {
      wireframe: true,
      equator: true,
      projection: true,
      trail: true,
      ghost: true,
    };
    const layerWrap = make("div", "qv-layers");
    layerWrap.setAttribute("role", "group");
    layerWrap.setAttribute("aria-label", "Visual layer toggles");
    for (const opt of LAYER_OPTIONS) {
      const btn = make("button", "qv-layer-btn is-active", opt.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", "true");
      btn.addEventListener("click", () => {
        layerState[opt.key] = !layerState[opt.key];
        btn.classList.toggle("is-active", layerState[opt.key]);
        btn.setAttribute("aria-pressed", String(layerState[opt.key]));
        scene.setLayers?.({ [opt.key]: layerState[opt.key] });
      });
      layerWrap.append(btn);
    }

    stageBar.append(camWrap, layerWrap);
    stage.append(stageBar);
    requestAnimationFrame(() => {
      if (camButtons[0]) moveIndicator(camButtons[0]);
    });
  }

  registerSphereDemoHandler((demo) => {
    loadPreset(demo.thetaDeg, demo.phiDeg, demo.tUs ?? 0, `Demo: ${demo.label}`);
  });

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
    steer: (theta, phi) => {
      stopPlayback();
      apply(stateFromAngles(theta, phi), { note: "Steering with your hand", phi });
    },
    loadPreset,
    dispose: () => {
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

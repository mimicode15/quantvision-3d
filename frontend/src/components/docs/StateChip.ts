import { make } from "../../dom";
import type { Noise } from "../../math/decoherence";
import type { CameraPreset, SceneLayers } from "../../scene/BlochScene";
import type { GateName } from "../ManualSliders";

export type ControlPulseTarget = "theta" | "phi" | "measure" | "noise" | "camera" | GateName;

export interface DocsActions {
  loadState(thetaDeg: number, phiDeg: number, tUs?: number, note?: string): void;
  applyGate(name: GateName): void;
  setCamera(preset: CameraPreset): void;
  setLayer(key: keyof SceneLayers, on: boolean): void;
  setNoise(next: Partial<Noise>): void;
  measureNow(source?: string): void;
  pulseControl(target: ControlPulseTarget): void;
}

export type ChipSpec =
  | {
      readonly kind: "state";
      readonly label: string;
      readonly thetaDeg: number;
      readonly phiDeg: number;
      readonly tUs?: number;
      readonly title: string;
    }
  | {
      readonly kind: "gate";
      readonly label: string;
      readonly gate: GateName;
      readonly title: string;
    }
  | {
      readonly kind: "camera";
      readonly label: string;
      readonly preset: CameraPreset;
      readonly title: string;
    };

export const STATE_CHIP_SPECS: Record<string, ChipSpec> = {
  "|0⟩": {
    kind: "state",
    label: "|0⟩",
    thetaDeg: 0,
    phiDeg: 0,
    title: "Load North Pole |0⟩ (θ=0°)",
  },
  "|1⟩": {
    kind: "state",
    label: "|1⟩",
    thetaDeg: 180,
    phiDeg: 0,
    title: "Load South Pole |1⟩ (θ=180°)",
  },
  "|+⟩": {
    kind: "state",
    label: "|+⟩",
    thetaDeg: 90,
    phiDeg: 0,
    title: "Load equator superposition |+⟩ (θ=90°, φ=0°)",
  },
  "|−⟩": {
    kind: "state",
    label: "|−⟩",
    thetaDeg: 90,
    phiDeg: 180,
    title: "Load equator superposition |−⟩ (θ=90°, φ=180°)",
  },
  "|-⟩": {
    kind: "state",
    label: "|−⟩",
    thetaDeg: 90,
    phiDeg: 180,
    title: "Load equator superposition |−⟩ (θ=90°, φ=180°)",
  },
  "|+i⟩": {
    kind: "state",
    label: "|+i⟩",
    thetaDeg: 90,
    phiDeg: 90,
    title: "Load phase state |+i⟩ (θ=90°, φ=90°)",
  },
  "|−i⟩": {
    kind: "state",
    label: "|−i⟩",
    thetaDeg: 90,
    phiDeg: 270,
    title: "Load phase state |−i⟩ (θ=90°, φ=270°)",
  },
  "|-i⟩": {
    kind: "state",
    label: "|−i⟩",
    thetaDeg: 90,
    phiDeg: 270,
    title: "Load phase state |−i⟩ (θ=90°, φ=270°)",
  },
};

export const GATE_CHIP_SPECS: Record<GateName, ChipSpec> = {
  X: { kind: "gate", label: "X", gate: "X", title: "Apply Pauli-X gate to the sphere" },
  Y: { kind: "gate", label: "Y", gate: "Y", title: "Apply Pauli-Y gate to the sphere" },
  Z: { kind: "gate", label: "Z", gate: "Z", title: "Apply Pauli-Z gate to the sphere" },
  H: { kind: "gate", label: "H", gate: "H", title: "Apply Hadamard (H) gate to the sphere" },
  S: { kind: "gate", label: "S", gate: "S", title: "Apply Phase S (+90°) gate to the sphere" },
  T: { kind: "gate", label: "T", gate: "T", title: "Apply Phase T (+45°) gate to the sphere" },
};

export const CAMERA_CHIP_SPECS: readonly ChipSpec[] = [
  { kind: "camera", label: "Iso", preset: "isometric", title: "Switch camera to Isometric view" },
  { kind: "camera", label: "Top Z", preset: "top", title: "Switch camera to Top Z view" },
  { kind: "camera", label: "Front X", preset: "front", title: "Switch camera to Front X view" },
  { kind: "camera", label: "Side Y", preset: "side", title: "Switch camera to Side Y view" },
];

/** Builds a clickable inline chip that animates the 3D sphere and pulses the matching left-panel control. */
export function createStateChip(spec: ChipSpec, actions: DocsActions): HTMLButtonElement {
  const btn = make("button", "qv-state-chip qv-state-chip--" + spec.kind);
  btn.type = "button";
  btn.title = spec.title;
  btn.setAttribute("aria-label", spec.title);

  const label = make("span", "qv-state-chip__label", spec.label);
  const icon = make("span", "qv-state-chip__play", "▶");
  icon.setAttribute("aria-hidden", "true");
  btn.append(label, icon);

  btn.addEventListener("click", () => {
    if (spec.kind === "state") {
      actions.loadState(spec.thetaDeg, spec.phiDeg, spec.tUs ?? 0, "Field Guide: " + spec.label);
      actions.pulseControl("theta");
    } else if (spec.kind === "gate") {
      actions.applyGate(spec.gate);
      actions.pulseControl(spec.gate);
    } else {
      actions.setCamera(spec.preset);
      actions.pulseControl("camera");
    }
  });

  return btn;
}

const INLINE_TOKEN_RE = /(\|(?:0|1|\+|-|−|\+i|-i|−i)⟩|\b(?:H|X|Y|Z|S|T)\b(?=[\s,.;:)]|$))/g;

/** Converts inline state kets and standalone gate letters in prose into live clickable chips. */
export function enrichTextWithChips(text: string, actions: DocsActions): DocumentFragment {
  const frag = document.createDocumentFragment();
  let lastIndex = 0;
  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    const token = match[0];
    const index = match.index;
    const prevChar = index > 0 ? text[index - 1] : " ";
    const nextSlice = text.slice(index + token.length, index + token.length + 10);
    const isAxisPhrase =
      /^[XYZ]$/.test(token) && /^(\s+basis|\s*=|\s*axis|-basis|\/Y)/i.test(nextSlice);
    const isInsideFormula = prevChar === "=" || prevChar === "/" || prevChar === "-";

    const spec =
      STATE_CHIP_SPECS[token] ??
      (!isAxisPhrase && !isInsideFormula ? GATE_CHIP_SPECS[token as GateName] : undefined);

    if (!spec) continue;

    if (index > lastIndex) {
      frag.append(document.createTextNode(text.slice(lastIndex, index)));
    }
    frag.append(createStateChip(spec, actions));
    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    frag.append(document.createTextNode(text.slice(lastIndex)));
  }
  return frag;
}

export type QuantumTermId =
  | "qubit"
  | "unitary-gates"
  | "decoherence"
  | "bloch-sphere"
  | "superposition"
  | "polar-theta"
  | "phase-phi"
  | "density-matrix"
  | "pure-state"
  | "mixed-state"
  | "hadamard"
  | "qiskit-parity"
  | "mediapipe"
  | "measurement";

export interface SphereDemo {
  readonly thetaDeg: number;
  readonly phiDeg: number;
  readonly tUs?: number;
  readonly label: string;
}

export interface QuantumTermEntry {
  readonly id: QuantumTermId;
  readonly term: string;
  readonly symbol?: string;
  readonly intuition: string;
  readonly svg: string;
  readonly demo?: SphereDemo;
}

export const QUANTUM_GLOSSARY: Record<QuantumTermId, QuantumTermEntry> = {
  qubit: {
    id: "qubit",
    term: "Qubit",
    symbol: "|ψ⟩",
    intuition:
      "The fundamental unit of quantum information: unlike a classical 0-or-1 bit, a qubit lives anywhere on a continuous sphere of probability amplitudes.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="18" stroke="#3A827D" stroke-width="1.2"/><ellipse cx="24" cy="24" rx="18" ry="5.5" stroke="#3A827D" stroke-opacity="0.55" stroke-width="1"/><g class="qvt-anim-sway" style="transform-origin:24px 24px"><line x1="24" y1="24" x2="34" y2="11" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/><circle cx="34" cy="11" r="2.8" fill="#7C63D8"/></g><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 60, phiDeg: 45, tUs: 0, label: "Pure qubit state" },
  },
  "unitary-gates": {
    id: "unitary-gates",
    term: "Unitary Gates",
    symbol: "U",
    intuition:
      "Reversible quantum operations that rotate the state vector cleanly across the Bloch sphere without ever shrinking its length or losing information.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="17" stroke="#3A827D" stroke-width="1.15"/><path d="M 24 7 A 17 17 0 0 1 41 24" stroke="#7C63D8" stroke-width="1.4" stroke-dasharray="3 2.5" class="qvt-anim-dash"/><g class="qvt-anim-rotate90" style="transform-origin:24px 24px"><line x1="24" y1="24" x2="24" y2="8" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="8" r="2.6" fill="#7C63D8"/></g><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 90, phiDeg: 0, tUs: 0, label: "Hadamard rotation to |+⟩" },
  },
  decoherence: {
    id: "decoherence",
    term: "T1 / T2 Decoherence",
    symbol: "T₁, T₂",
    intuition:
      "Real superconducting qubits leak energy toward |0⟩ (T1) and lose relative phase coherence (T2), causing the Bloch vector to shrink inward into a mixed state.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="18" stroke="#3A827D" stroke-width="1.15"/><circle cx="24" cy="24" r="7" fill="#7C63D8" fill-opacity="0.14" class="qvt-anim-pulse"/><line x1="24" y1="24" x2="39" y2="17" stroke="#181816" stroke-opacity="0.22" stroke-width="1.1" stroke-dasharray="2 2"/><g class="qvt-anim-shrink" style="transform-origin:24px 24px"><line x1="24" y1="24" x2="39" y2="17" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/><circle cx="39" cy="17" r="2.6" fill="#7C63D8"/></g><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 90, phiDeg: 0, tUs: 70, label: "70 µs T1/T2 decoherence" },
  },
  "bloch-sphere": {
    id: "bloch-sphere",
    term: "Bloch Sphere",
    symbol: "S²",
    intuition:
      "A 3D geometric map of every possible single-qubit state: pure states lie on the unit surface, while noisy mixed states sit inside the interior.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="18" stroke="#3A827D" stroke-width="1.2"/><ellipse cx="24" cy="24" rx="18" ry="6" stroke="#3A827D" stroke-opacity="0.6" stroke-width="1"/><ellipse cx="24" cy="24" rx="6.5" ry="18" stroke="#181816" stroke-opacity="0.25" stroke-width="0.9" stroke-dasharray="2 2.5"/><line x1="24" y1="4" x2="24" y2="44" stroke="#181816" stroke-opacity="0.32" stroke-width="0.9"/><circle cx="24" cy="6" r="2" fill="#181816"/><circle cx="24" cy="42" r="2" fill="#181816"/><circle cx="35" cy="14" r="2.8" fill="#7C63D8" class="qvt-anim-pulse"/></svg>',
    demo: { thetaDeg: 55, phiDeg: 35, tUs: 0, label: "Bloch sphere coordinates" },
  },
  superposition: {
    id: "superposition",
    term: "Superposition",
    symbol: "α|0⟩ + β|1⟩",
    intuition:
      "A coherent linear blend of |0⟩ and |1⟩ before measurement. On the equator (θ = 90°), both outcomes are equally likely yet still interfere.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><line x1="4" y1="24" x2="44" y2="24" stroke="#181816" stroke-opacity="0.22" stroke-width="0.9"/><path d="M 4 24 Q 14 8, 24 24 T 44 24" stroke="#3A827D" stroke-width="1.4" fill="none" class="qvt-anim-wave"/><path d="M 4 24 Q 14 38, 24 24 T 44 24" stroke="#7C63D8" stroke-width="1.6" fill="none" class="qvt-anim-wave-alt"/></svg>',
    demo: { thetaDeg: 90, phiDeg: 0, tUs: 0, label: "Equal superposition |+⟩" },
  },
  "polar-theta": {
    id: "polar-theta",
    term: "Polar Angle θ",
    symbol: "θ",
    intuition:
      "The tilt down from the north pole |0⟩ (0°) to the south pole |1⟩ (180°). It directly controls measurement odds: P(|0⟩) = cos²(θ/2).",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="18" stroke="#3A827D" stroke-opacity="0.55" stroke-width="1.1"/><line x1="24" y1="6" x2="24" y2="42" stroke="#181816" stroke-opacity="0.32" stroke-width="1"/><path d="M 24 13 A 11 11 0 0 1 33 18" stroke="#3A827D" stroke-width="1.4" fill="none"/><g class="qvt-anim-polar" style="transform-origin:24px 24px"><line x1="24" y1="24" x2="36" y2="14" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/><circle cx="36" cy="14" r="2.6" fill="#7C63D8"/></g><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 120, phiDeg: 20, tUs: 0, label: "Polar tilt θ = 120°" },
  },
  "phase-phi": {
    id: "phase-phi",
    term: "Azimuthal Phase φ",
    symbol: "φ",
    intuition:
      "The longitude angle around the equator (0°–360°). Invisible to a direct Z-measurement, yet decisive whenever gates recombine amplitudes by interference.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><ellipse cx="24" cy="26" rx="18" ry="8" stroke="#3A827D" stroke-width="1.2"/><path d="M 24 26 L 42 26 A 18 8 0 0 0 32 19 Z" fill="#7C63D8" fill-opacity="0.16"/><circle cx="24" cy="26" r="1.8" fill="#181816"/><g class="qvt-anim-orbit" style="transform-origin:24px 26px"><line x1="24" y1="26" x2="38" y2="21" stroke="#7C63D8" stroke-width="1.8" stroke-linecap="round"/><circle cx="38" cy="21" r="2.8" fill="#7C63D8"/></g></svg>',
    demo: { thetaDeg: 90, phiDeg: 90, tUs: 0, label: "Phase state |+i⟩ (φ = 90°)" },
  },
  "density-matrix": {
    id: "density-matrix",
    term: "Density Matrix ρ",
    symbol: "ρ",
    intuition:
      "A 2×2 matrix describing both pure and noisy states. Its diagonal holds Z-measurement probabilities; its off-diagonals measure quantum coherence.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><path d="M 12 10 L 8 10 L 8 38 L 12 38" stroke="#181816" stroke-width="1.4"/><path d="M 36 10 L 40 10 L 40 38 L 36 38" stroke="#181816" stroke-width="1.4"/><rect x="13" y="13" width="9" height="9" rx="1.5" fill="#7C63D8" fill-opacity="0.75"/><rect x="26" y="13" width="9" height="9" rx="1.5" fill="#3A827D" fill-opacity="0.35" class="qvt-anim-pulse"/><rect x="13" y="26" width="9" height="9" rx="1.5" fill="#3A827D" fill-opacity="0.35" class="qvt-anim-pulse"/><rect x="26" y="26" width="9" height="9" rx="1.5" fill="#7C63D8" fill-opacity="0.45"/></svg>',
    demo: { thetaDeg: 75, phiDeg: 45, tUs: 45, label: "Decohered density matrix ρ" },
  },
  "pure-state": {
    id: "pure-state",
    term: "Pure State",
    symbol: "Tr(ρ²) = 1",
    intuition:
      "A state with complete phase coherence and zero classical uncertainty. Its Bloch vector reaches all the way to the unit surface (|r| = 1).",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="17" stroke="#3A827D" stroke-width="1.2"/><line x1="24" y1="24" x2="36" y2="12" stroke="#7C63D8" stroke-width="2.1" stroke-linecap="round"/><circle cx="36" cy="12" r="3.2" fill="#7C63D8"/><circle cx="36" cy="12" r="6" stroke="#7C63D8" stroke-opacity="0.35" stroke-width="1" class="qvt-anim-pulse"/><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 45, phiDeg: 45, tUs: 0, label: "Pure surface state" },
  },
  "mixed-state": {
    id: "mixed-state",
    term: "Mixed State",
    symbol: "Tr(ρ²) < 1",
    intuition:
      "A statistical blend created by hardware noise or entanglement with the environment. Its shortened Bloch vector sits inside the sphere with an uncertainty cloud.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="17" stroke="#3A827D" stroke-opacity="0.55" stroke-width="1.1"/><circle cx="30" cy="18" r="8" fill="#7C63D8" fill-opacity="0.16" stroke="#7C63D8" stroke-opacity="0.45" stroke-dasharray="2 2" class="qvt-anim-pulse"/><line x1="24" y1="24" x2="30" y2="18" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="18" r="2.4" fill="#7C63D8"/><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 90, phiDeg: 30, tUs: 90, label: "Mixed interior state" },
  },
  hadamard: {
    id: "hadamard",
    term: "Hadamard Gate",
    symbol: "H",
    intuition:
      "The signature superposition gate: a 180° rotation about the X+Z diagonal that turns |0⟩ into |+⟩ and maps interference back to the Z-axis.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="3" fill="#FAF8F3" stroke="#181816" stroke-width="1.2"/><path d="M 16 32 L 32 16" stroke="#3A827D" stroke-width="1" stroke-dasharray="2 2"/><text x="24" y="29" text-anchor="middle" font-family="Times New Roman, Times, serif" font-size="18" fill="#7C63D8">H</text></svg>',
    demo: { thetaDeg: 90, phiDeg: 0, tUs: 0, label: "H|0⟩ = |+⟩" },
  },
  "qiskit-parity": {
    id: "qiskit-parity",
    term: "Qiskit Parity",
    symbol: "≡",
    intuition:
      "QuantVision cross-checks its local T1/T2 Kraus-channel math against IBM Qiskit thermal relaxation so every Bloch coordinate matches to floating-point precision.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="17" cy="24" r="10" stroke="#3A827D" stroke-width="1.2"/><circle cx="31" cy="24" r="10" stroke="#7C63D8" stroke-width="1.2"/><path d="M 21 24 L 23.5 26.5 L 28 21.5" stroke="#181816" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    demo: { thetaDeg: 90, phiDeg: 45, tUs: 60, label: "Verify T1/T2 parity" },
  },
  mediapipe: {
    id: "mediapipe",
    term: "Local MediaPipe",
    symbol: "21 pts",
    intuition:
      "On-device hand-landmark tracking runs entirely inside your browser via WebAssembly—steering θ and φ with pinch gestures while video never leaves your computer.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><path d="M 14 34 L 16 18 L 22 25 L 24 12 L 28 25 L 33 16 L 34 34 Z" stroke="#3A827D" stroke-width="1.2" fill="#3A827D" fill-opacity="0.08"/><circle cx="16" cy="18" r="2.2" fill="#7C63D8" class="qvt-anim-pulse"/><circle cx="24" cy="12" r="2.2" fill="#7C63D8"/><circle cx="33" cy="16" r="2.2" fill="#7C63D8"/><circle cx="24" cy="31" r="2" fill="#181816"/></svg>',
  },
  measurement: {
    id: "measurement",
    term: "Measurement Collapse",
    symbol: "Mz",
    intuition:
      "Reading a qubit in the Z-basis forces a definite |0⟩ or |1⟩ outcome with Born-rule odds cos²(θ/2) and sin²(θ/2), snapping the vector straight to that pole.",
    svg: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="17" stroke="#3A827D" stroke-width="1.15"/><line x1="24" y1="24" x2="35" y2="16" stroke="#181816" stroke-opacity="0.25" stroke-width="1.1" stroke-dasharray="2 2"/><line x1="24" y1="24" x2="24" y2="7" stroke="#7C63D8" stroke-width="2.1" stroke-linecap="round"/><circle cx="24" cy="7" r="2.8" fill="#7C63D8"/><ellipse cx="24" cy="12" rx="9" ry="3" stroke="#7C63D8" stroke-opacity="0.55" stroke-width="1.1" class="qvt-anim-ripple"/><circle cx="24" cy="24" r="1.8" fill="#181816"/></svg>',
    demo: { thetaDeg: 0, phiDeg: 0, tUs: 0, label: "Collapsed pole |0⟩" },
  },
};

export interface GlossaryPattern {
  readonly id: QuantumTermId;
  readonly regex: RegExp;
}

/** Ordered longest-first so compound terms match before shorter stems. */
export const GLOSSARY_PATTERNS: readonly GlossaryPattern[] = [
  {
    id: "decoherence",
    regex:
      /\b(T1\/T2(?:\s+hardware)?\s+decoherence|hardware\s+decoherence|T1\/T2\s+noise|decoherence)\b/i,
  },
  { id: "unitary-gates", regex: /\b(unitary\s+gates?|quantum\s+gates?)\b/i },
  { id: "bloch-sphere", regex: /\b(Bloch\s+sphere)\b/i },
  { id: "density-matrix", regex: /\b(density\s+matrix(?:\s+ρ)?)\b/i },
  { id: "qiskit-parity", regex: /\b(Qiskit\s+Parity)\b/i },
  { id: "mediapipe", regex: /\b(Local\s+MediaPipe|MediaPipe)\b/i },
  { id: "pure-state", regex: /\b(pure\s+states?)\b/i },
  { id: "mixed-state", regex: /\b(mixed\s+states?)\b/i },
  { id: "hadamard", regex: /\b(Hadamard(?:\s+gate)?)\b/i },
  { id: "superposition", regex: /\b(superposition)\b/i },
  { id: "polar-theta", regex: /\b(polar\s+angle\s+θ|polar\s+θ)\b/i },
  { id: "phase-phi", regex: /\b(azimuthal\s+phase\s+φ|relative\s+phase\s+φ?|phase\s+φ)\b/i },
  { id: "measurement", regex: /\b(measurement\s+collapse|measurement)\b/i },
  { id: "qubit", regex: /\b(qubits?)\b/i },
];

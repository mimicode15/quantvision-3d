// Verifiable quantum documentation data. Plain data so it can be tested without a browser.

export type Block =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "math"; tex: string; caption?: string };

export interface DocSection {
  id: string;
  title: string;
  blocks: Block[];
}

export interface EquationSymbol {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly plainEnglish: string;
  readonly mathDetail: string;
}

export interface DeepDiveTab {
  readonly id: string;
  readonly label: string;
  readonly body: string;
  readonly copyText: string;
}

export interface GlossaryTerm {
  readonly term: string;
  readonly symbol?: string;
  readonly category: "State" | "Gates" | "Measurement" | "Noise";
  readonly definition: string;
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: "hands",
    title: "Hand controls",
    blocks: [
      {
        kind: "list",
        items: [
          "Press Enable camera and hold one hand in view.",
          "Pinch your thumb and first finger together to grab the arrow.",
          "While pinching, move your hand up or down to change θ, the angle from the north pole.",
          "Tilt your wrist left or right to change φ, the angle around the sphere.",
          "Let go to keep the state where it is.",
          "Hold an open palm still for about a second to measure.",
        ],
      },
      {
        kind: "p",
        text: "No camera, or don't want to use it? The θ and φ sliders, gate buttons, preset scenarios, and clickable 3D poles do the same things. Video stays locally in your browser via MediaPipe and is never uploaded.",
      },
    ],
  },
  {
    id: "sphere",
    title: "What you are looking at",
    blocks: [
      {
        kind: "p",
        text: "One qubit, drawn as an arrow inside a unit sphere (the Bloch sphere). Every point on the surface is a pure single-qubit state, and every interior point is a noisy mixed state. It is an abstract state map—not physical 3D space—and because it shows a single qubit, entanglement (which requires two or more qubits) is outside its scope.",
      },
      {
        kind: "list",
        items: [
          "North pole is |0⟩ (z = +1). Measuring in the computational Z basis always gives 0.",
          "South pole is |1⟩ (z = −1). Measuring in the Z basis always gives 1.",
          "On the equator (z = 0), 0 and 1 are each 50% likely. The labelled cardinal points are |+⟩, |−⟩, |+i⟩, and |−i⟩.",
          "Height z = cos(θ) determines the Z-basis probabilities completely.",
          "Azimuth φ is the relative phase. It leaves Z-basis odds unchanged, but determines interference when later gates act.",
          "Click any of the 6 cardinal pole dots on the 3D sphere to inspect and snap straight to that state.",
        ],
      },
      {
        kind: "p",
        text: "Single-qubit gates are exact rotations of the Bloch sphere: X, Y, and Z are 180° (π) turns about their axes; H rotates |0⟩ to |+⟩ (and |+⟩ back to |0⟩); S is a 90° (π/2) turn about z; T is a 45° (π/4) turn about z. Measurement is non-unitary: the state collapses probabilistically to |0⟩ or |1⟩.",
      },
    ],
  },
  {
    id: "math",
    title: "The math",
    blocks: [
      {
        kind: "p",
        text: "Every pure single-qubit state (up to an unobservable global phase) is parameterized by two angles θ ∈ [0, π] and φ ∈ [0, 2π):",
      },
      {
        kind: "math",
        tex: "|\\psi\\rangle = \\cos\\tfrac{\\theta}{2}\\,|0\\rangle + e^{i\\varphi}\\sin\\tfrac{\\theta}{2}\\,|1\\rangle",
      },
      { kind: "p", text: "The Bloch vector r = (x, y, z) maps those angles onto the unit sphere:" },
      {
        kind: "math",
        tex: "x = \\sin\\theta\\cos\\varphi,\\quad y = \\sin\\theta\\sin\\varphi,\\quad z = \\cos\\theta",
      },
      {
        kind: "p",
        text: "By the Born rule, the probability of measuring 0 depends only on θ (equivalently z):",
      },
      {
        kind: "math",
        tex: "P(0) = \\cos^2\\tfrac{\\theta}{2} = \\frac{1+z}{2},\\quad P(1) = \\sin^2\\tfrac{\\theta}{2} = \\frac{1-z}{2}",
      },
      {
        kind: "p",
        text: "The 2×2 density matrix ρ generalizes pure states to noisy mixed states. Its diagonal entries are P(0) and P(1); its off-diagonal entries measure quantum coherence:",
      },
      {
        kind: "math",
        tex: "\\rho = \\tfrac{1}{2}\\left(I + xX + yY + zZ\\right) = \\begin{pmatrix} P(0) & \\rho_{01} \\\\ \\rho_{01}^{*} & P(1) \\end{pmatrix}",
      },
      { kind: "p", text: "Purity Tr(ρ²) quantifies how close the qubit is to a pure state:" },
      {
        kind: "math",
        tex: "\\operatorname{Tr}\\rho^2 = \\frac{1+x^2+y^2+z^2}{2}",
        caption:
          "1.000 is a pure state on the surface; 0.500 is the maximally mixed state at the center.",
      },
    ],
  },
  {
    id: "noise",
    title: "Hardware reality check",
    blocks: [
      {
        kind: "p",
        text: "Real superconducting and trapped-ion qubits couple to their environment. QuantVision models amplitude damping (T1 energy relaxation toward |0⟩) and phase damping (T2 dephasing) via standard Kraus operators—verified against Qiskit Aer's thermal_relaxation_error.",
      },
      {
        kind: "math",
        tex: "x(t) = x_0 e^{-t/T_2},\\quad y(t) = y_0 e^{-t/T_2},\\quad z(t) = 1 - (1 - z_0)e^{-t/T_1}",
        caption:
          "Physical constraint: T2 ≤ 2·T1 (energy relaxation always causes at least half as much dephasing).",
      },
      {
        kind: "p",
        text: "As t grows, the equatorial components shrink exponentially at rate 1/T2 while z relaxes toward +1 (the ground state |0⟩) at rate 1/T1. The faint teal ghost vector marks where the ideal noise-free state would remain.",
      },
    ],
  },
];

export const EQUATION_SYMBOLS: readonly EquationSymbol[] = [
  {
    id: "psi",
    symbol: "|ψ⟩",
    name: "Quantum state ket",
    plainEnglish: "Dirac notation for the qubit's complete pure state vector.",
    mathDetail: "|ψ⟩ ∈ ℂ² with unit norm ⟨ψ|ψ⟩ = |α|² + |β|² = 1.",
  },
  {
    id: "cos",
    symbol: "cos(θ/2)",
    name: "Amplitude of |0⟩",
    plainEnglish: "Controls how much |0⟩ is in the superposition. Squaring it gives P(0).",
    mathDetail: "Real non-negative weight α = cos(θ/2) ∈ [0, 1]; P(0) = cos²(θ/2) = (1+z)/2.",
  },
  {
    id: "phase",
    symbol: "e^{iφ}",
    name: "Relative phase factor",
    plainEnglish: "Rotates the qubit around the equator without changing Z-basis probabilities.",
    mathDetail:
      "Unit complex number e^{iφ} = cos(φ) + i·sin(φ). Measurable via X/Y gates & interference.",
  },
  {
    id: "sin",
    symbol: "sin(θ/2)",
    name: "Amplitude magnitude of |1⟩",
    plainEnglish: "Controls how much |1⟩ is in the superposition. Squaring it gives P(1).",
    mathDetail: "|β| = sin(θ/2) ∈ [0, 1]; P(1) = sin²(θ/2) = (1−z)/2, so P(0)+P(1) = 1.",
  },
  {
    id: "rho",
    symbol: "ρ",
    name: "Density matrix",
    plainEnglish: "A 2×2 table that describes both ideal pure states and noisy mixed states.",
    mathDetail: "ρ = ½(I + xX + yY + zZ). Hermitian, positive semidefinite, with Tr(ρ) = 1.",
  },
  {
    id: "bloch",
    symbol: "r = (x,y,z)",
    name: "Bloch vector",
    plainEnglish: "The 3D arrow you see inside the sphere. Shorter than 1 means noise has acted.",
    mathDetail: "Expectation values x=⟨X⟩, y=⟨Y⟩, z=⟨Z⟩ with |r| ≤ 1.",
  },
  {
    id: "purity",
    symbol: "Tr(ρ²)",
    name: "State purity",
    plainEnglish: "Score from 0.5 (completely scrambled by noise) to 1.0 (ideal pure qubit).",
    mathDetail: "Tr(ρ²) = (1 + |r|²)/2 ∈ [0.5, 1.0]. Equals 1 iff |r| = 1.",
  },
];

export const DEEP_DIVE_TABS: readonly DeepDiveTab[] = [
  {
    id: "intuition",
    label: "Intuition",
    body: "Think of θ as latitude (North Pole = 100% zero, Equator = 50/50, South Pole = 100% one) and φ as longitude (hidden from an immediate Z measurement, but decisive when you apply H or another gate). Noise pulls the arrow inward toward the center before relaxing it up toward |0⟩.",
    copyText:
      "Bloch sphere intuition: θ = latitude (P(0) = cos²(θ/2)), φ = longitude (relative phase driving interference), |r| < 1 = decoherence/mixed state.",
  },
  {
    id: "formulation",
    label: "Math",
    body: "Pure state: |ψ⟩ = cos(θ/2)|0⟩ + e^{iφ}sin(θ/2)|1⟩. Bloch coordinates: (sin θ cos φ, sin θ sin φ, cos θ). Unitary gate U acts as |ψ'⟩ = U|ψ⟩, corresponding to an SO(3) rotation of r. Thermal relaxation evolves x,y by e^{-t/T2} and z toward +1 by e^{-t/T1} with T2 ≤ 2·T1.",
    copyText:
      "|ψ⟩ = cos(θ/2)|0⟩ + e^{iφ}sin(θ/2)|1⟩; r = (sin θ cos φ, sin θ sin φ, cos θ); P(0) = (1+z)/2; Tr(ρ²) = (1+|r|²)/2; x(t)=x0 e^{-t/T2}, z(t)=1-(1-z0)e^{-t/T1}.",
  },
  {
    id: "qiskit",
    label: "Qiskit parity",
    body: "QuantVision's in-browser Kraus channel matches Qiskit Aer's thermal_relaxation_error(t1, t2, time) to machine precision (< 1e-12 in backend tests). When the FastAPI Qiskit backend is online, the Hardware Reality Check card compares the browser Bloch vector against Qiskit automatically.",
    copyText:
      "from qiskit_aer.noise import thermal_relaxation_error\nerr = thermal_relaxation_error(t1=100e-6, t2=80e-6, time=60e-6)",
  },
];

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    term: "Qubit",
    symbol: "|ψ⟩",
    category: "State",
    definition:
      "The basic unit of quantum information. Unlike a classical bit (strictly 0 or 1), a pure qubit exists in a normalized complex linear combination α|0⟩ + β|1⟩.",
  },
  {
    term: "Superposition",
    symbol: "α|0⟩ + β|1⟩",
    category: "State",
    definition:
      "A coherent combination of basis states |0⟩ and |1⟩ with complex amplitudes α and β. Measuring returns a single classical outcome (0 or 1), not both at once.",
  },
  {
    term: "Ket (Dirac notation)",
    symbol: "|0⟩, |1⟩",
    category: "State",
    definition:
      "Column-vector shorthand introduced by Paul Dirac. |0⟩ = [1, 0]ᵀ and |1⟩ = [0, 1]ᵀ form the standard computational (Z) basis.",
  },
  {
    term: "Bloch Sphere",
    symbol: "|r| ≤ 1",
    category: "State",
    definition:
      "A unit sphere that maps every single-qubit state to a 3D vector r = (x, y, z). Surface points (|r|=1) are pure states; interior points (|r|<1) are mixed states.",
  },
  {
    term: "Polar Angle (θ)",
    symbol: "θ ∈ [0, π]",
    category: "State",
    definition:
      "The angle measured down from the North Pole |0⟩. θ=0° is |0⟩, θ=90° is the equator (50/50 odds), and θ=180° is |1⟩.",
  },
  {
    term: "Relative Phase (φ)",
    symbol: "φ ∈ [0, 2π)",
    category: "State",
    definition:
      "The azimuth angle around the equator. It does not alter Z-basis measurement probabilities, but governs constructive and destructive interference under later gates.",
  },
  {
    term: "Unitary Gate",
    symbol: "U†U = I",
    category: "Gates",
    definition:
      "A reversible quantum operation that preserves total probability. On the Bloch sphere, every single-qubit unitary gate is a rigid 3D rotation.",
  },
  {
    term: "Hadamard Gate (H)",
    symbol: "H",
    category: "Gates",
    definition:
      "Maps |0⟩ → |+⟩ and |1⟩ → |−⟩ (a 180° rotation about the diagonal axis (x+z)/√2). Applying H twice returns the original state.",
  },
  {
    term: "Pauli Gates (X, Y, Z)",
    symbol: "X, Y, Z",
    category: "Gates",
    definition:
      "180° (π) rotations around the x, y, and z axes. X is the quantum bit-flip (|0⟩ ↔ |1⟩); Z is the phase-flip (|+⟩ ↔ |−⟩).",
  },
  {
    term: "S and T Gates",
    symbol: "S, T",
    category: "Gates",
    definition:
      "Phase rotations around the z axis: S rotates φ by +90° (π/2) and T rotates φ by +45° (π/4). T is essential for universal fault-tolerant gate sets.",
  },
  {
    term: "Born Rule",
    symbol: "P(0) = |α|²",
    category: "Measurement",
    definition:
      "The fundamental rule linking amplitudes to probabilities: measuring |ψ⟩ = α|0⟩ + β|1⟩ yields 0 with probability |α|² = cos²(θ/2) and 1 with probability |β|² = sin²(θ/2).",
  },
  {
    term: "Measurement Collapse",
    symbol: "|ψ⟩ → |0⟩ or |1⟩",
    category: "Measurement",
    definition:
      "Reading a qubit in the Z basis projects it irreversibly onto |0⟩ or |1⟩ according to the Born rule, erasing its prior superposition and phase.",
  },
  {
    term: "Density Matrix (ρ)",
    symbol: "ρ = ½(I + r·σ)",
    category: "Noise",
    definition:
      "A 2×2 matrix representation needed once environmental noise makes a qubit's state uncertain (mixed). For a pure state, ρ = |ψ⟩⟨ψ|.",
  },
  {
    term: "Purity",
    symbol: "Tr(ρ²)",
    category: "Noise",
    definition:
      "Measures how intact a quantum state is: 1.000 means a pure state on the sphere's surface; 0.500 means a maximally mixed state at the origin with zero coherence.",
  },
  {
    term: "T1 Relaxation",
    symbol: "T1 (µs)",
    category: "Noise",
    definition:
      "Energy relaxation time (amplitude damping): the characteristic timescale over which an excited |1⟩ qubit loses energy to its environment and decays toward ground state |0⟩.",
  },
  {
    term: "T2 Dephasing",
    symbol: "T2 ≤ 2·T1",
    category: "Noise",
    definition:
      "Coherence time (phase damping): how fast relative phase φ scrambles, shrinking x and y toward zero. Physics enforces T2 ≤ 2·T1.",
  },
];

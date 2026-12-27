export type ResourceCategory =
  "Hands-On Labs" | "Textbooks & Courses" | "Open-Source SDKs" | "Quantum Economics";

export interface QuantumResource {
  readonly id: string;
  readonly title: string;
  readonly org: string;
  readonly category: ResourceCategory;
  readonly level: "Beginner" | "Intermediate" | "Research";
  readonly url: string;
  readonly summary: string;
  readonly whyItMatters: string;
  /** Optional deep-link into #/play to experiment alongside the resource. */
  readonly simulatorLink?: {
    readonly label: string;
    readonly hash: string;
  };
}

export const RESOURCE_CATEGORIES: readonly ("All" | ResourceCategory)[] = [
  "All",
  "Hands-On Labs",
  "Textbooks & Courses",
  "Open-Source SDKs",
  "Quantum Economics",
];

/** Every URL below was live-verified (HTTP 200) before inclusion. */
export const QUANTUM_RESOURCES: readonly QuantumResource[] = [
  {
    id: "ibm-learning",
    title: "IBM Quantum Learning",
    org: "IBM Quantum",
    category: "Textbooks & Courses",
    level: "Beginner",
    url: "https://learning.quantum.ibm.com/",
    summary:
      "Free structured courses from John Watrous covering Basics of Quantum Information, single-qubit gates, entanglement, and quantum error correction.",
    whyItMatters:
      "The gold-standard modern curriculum aligned with Qiskit—great next step right after mastering the single-qubit Bloch sphere.",
    simulatorLink: { label: "Try |+⟩ in Simulator", hash: "#/play?theta=90&phi=0" },
  },
  {
    id: "quantum-country",
    title: "Quantum Computing for the Very Curious",
    org: "Andy Matuschak & Michael Nielsen",
    category: "Textbooks & Courses",
    level: "Beginner",
    url: "https://quantum.country/qcvc",
    summary:
      "A guided mnemonic essay that builds intuition for qubits, complex amplitudes, Hadamard interference, and Grover's search using spaced-repetition checks.",
    whyItMatters:
      "Explains why relative phase φ matters even when Z-basis probabilities stay 50/50.",
    simulatorLink: { label: "Compare |+⟩ vs |+i⟩", hash: "#/play?theta=90&phi=90" },
  },
  {
    id: "quirk",
    title: "Quirk — Drag-and-Drop Circuit Simulator",
    org: "Craig Gidney",
    category: "Hands-On Labs",
    level: "Beginner",
    url: "https://algassert.com/quirk",
    summary:
      "Real-time browser-based multi-qubit quantum circuit simulator with live Bloch spheres, amplitude displays, and phase disks on every wire.",
    whyItMatters:
      "When you are ready to go from QuantVision's 1-qubit Bloch sphere to 2-qubit entanglement (CNOT / Bell states), Quirk runs instantaneously in your browser.",
    simulatorLink: { label: "Try T-Gate State", hash: "#/play?theta=90&phi=45" },
  },
  {
    id: "pennylane-codebook",
    title: "PennyLane Quantum Codebook",
    org: "Xanadu",
    category: "Hands-On Labs",
    level: "Intermediate",
    url: "https://pennylane.ai/codebook",
    summary:
      "Hands-on Python coding exercises covering single-qubit rotations, measurement statistics, quantum algorithms, and noisy channels.",
    whyItMatters:
      "Lets you translate Bloch-sphere intuition directly into runnable quantum circuit code.",
  },
  {
    id: "qiskit-docs",
    title: "Qiskit Documentation & Guides",
    org: "IBM Quantum",
    category: "Open-Source SDKs",
    level: "Intermediate",
    url: "https://docs.quantum.ibm.com/",
    summary:
      "Official reference for Qiskit and Qiskit Aer—the exact SDK QuantVision's FastAPI backend uses to verify T1/T2 thermal relaxation parity.",
    whyItMatters:
      "Run real circuits on simulators or IBM Quantum cloud hardware using the same noise models you explore in QuantVision.",
    simulatorLink: { label: "Inspect T1/T2 Decay", hash: "#/play?theta=90&phi=0&t=60" },
  },
  {
    id: "qutip",
    title: "QuTiP — Quantum Toolbox in Python",
    org: "QuTiP Collaboration",
    category: "Open-Source SDKs",
    level: "Research",
    url: "https://qutip.org/",
    summary:
      "Open-source Python library for open quantum systems, Lindblad master equations, Bloch sphere plotting, and decoherence dynamics.",
    whyItMatters:
      "The standard academic tool for modeling continuous-time T1/T2 dynamics beyond discrete gates.",
  },
  {
    id: "cirq",
    title: "Cirq — Quantum Circuits for NISQ Hardware",
    org: "Google Quantum AI",
    category: "Open-Source SDKs",
    level: "Intermediate",
    url: "https://quantumai.google/cirq",
    summary:
      "Python framework designed for writing, optimizing, and simulating quantum circuits tailored to noisy intermediate-scale quantum (NISQ) processors.",
    whyItMatters:
      "Highlights hardware-level constraints like native gate sets, qubit topology, and gate-duration noise.",
  },
  {
    id: "mit-804",
    title: "MIT 8.04 Quantum Physics I",
    org: "MIT OpenCourseWare",
    category: "Textbooks & Courses",
    level: "Intermediate",
    url: "https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/",
    summary:
      "Full undergraduate lecture videos, notes, and problem sets introducing wave mechanics, superposition, operators, and measurement.",
    whyItMatters:
      "Grounds quantum computing notation in the underlying physics of quantum mechanics.",
  },
  {
    id: "qubit-by-qubit",
    title: "Qubit by Qubit",
    org: "The Coding School",
    category: "Textbooks & Courses",
    level: "Beginner",
    url: "https://www.qubitbyqubit.org/",
    summary:
      "Student-accessible quantum computing programs, workshops, and introductory materials built specifically for high school and early college learners.",
    whyItMatters:
      "A welcoming community for students building their first quantum computing projects.",
  },
  {
    id: "arxiv-quant-ph",
    title: "arXiv quant-ph Preprints",
    org: "Cornell University / arXiv",
    category: "Open-Source SDKs",
    level: "Research",
    url: "https://arxiv.org/list/quant-ph/recent",
    summary:
      "Daily open-access research papers across quantum error correction, superconducting qubits, trapped ions, and quantum algorithms.",
    whyItMatters:
      "Where every new hardware milestone—coherence times, logical qubits, and fault-tolerance benchmarks—is published first.",
  },
  {
    id: "future-economists",
    title: "Future Economists — Frontier Tech Economics",
    org: "Future Economists",
    category: "Quantum Economics",
    level: "Beginner",
    url: "https://futureeconomists.com/",
    summary:
      "Student-led deep-tech economics publication examining how hardware bottlenecks, capital allocation, and frontier science reshape markets—from space and AI to quantum computing and post-quantum finance.",
    whyItMatters:
      "Connects the physics of T1/T2 decoherence you see in QuantVision to why fault-tolerant quantum hardware is a billion-dollar economic bottleneck.",
    simulatorLink: { label: "See Decoherence in 3D", hash: "#/play?theta=90&phi=0&t=80" },
  },
];

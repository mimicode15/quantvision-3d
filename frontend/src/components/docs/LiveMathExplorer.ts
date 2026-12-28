import type { AppStateSnapshot } from "../../app";
import { make } from "../../dom";
import type { GateName } from "../ManualSliders";
import type { DocsActions } from "./StateChip";

type MathTermId = "cos" | "phase" | "sin";

interface GateInfo {
  readonly name: GateName;
  readonly title: string;
  readonly axis: string;
  readonly matrix: readonly [readonly [string, string], readonly [string, string]];
  readonly note: string;
}

const GATE_INFO: readonly GateInfo[] = [
  {
    name: "H",
    title: "Hadamard (H)",
    axis: "180° about (X + Z)/√2",
    matrix: [
      ["1/√2", "1/√2"],
      ["1/√2", "−1/√2"],
    ],
    note: "Maps |0⟩ → |+⟩ and |1⟩ → |−⟩; creates equal superposition.",
  },
  {
    name: "X",
    title: "Pauli-X (Bit Flip)",
    axis: "180° about X",
    matrix: [
      ["0", "1"],
      ["1", "0"],
    ],
    note: "Swaps North Pole |0⟩ and South Pole |1⟩.",
  },
  {
    name: "Y",
    title: "Pauli-Y",
    axis: "180° about Y",
    matrix: [
      ["0", "−i"],
      ["i", "0"],
    ],
    note: "Combined bit flip and relative phase flip.",
  },
  {
    name: "Z",
    title: "Pauli-Z (Phase Flip)",
    axis: "180° about Z",
    matrix: [
      ["1", "0"],
      ["0", "−1"],
    ],
    note: "Leaves Z-basis odds unchanged; flips |+⟩ to |−⟩.",
  },
  {
    name: "S",
    title: "Phase S (√Z)",
    axis: "+90° about Z",
    matrix: [
      ["1", "0"],
      ["0", "i"],
    ],
    note: "Rotates equator phase φ by +90° (|+⟩ → |+i⟩).",
  },
  {
    name: "T",
    title: "Phase T (π/8 Gate)",
    axis: "+45° about Z",
    matrix: [
      ["1", "0"],
      ["0", "e^(iπ/4)"],
    ],
    note: "Rotates equator phase φ by +45°; key for universal quantum computing.",
  },
];

export interface LiveMathExplorerHandle {
  readonly element: HTMLElement;
  update(snap: AppStateSnapshot): void;
}

/** Live Equation & Density Matrix Explorer + Gate Sandbox Accordion synced at 60fps. */
export function buildLiveMathExplorer(actions: DocsActions): LiveMathExplorerHandle {
  const wrap = make("div", "qv-math-widget");

  const eqCard = make("div", "qv-math-card");
  eqCard.append(make("span", "qv-guide-widget__kicker", "LIVE EQUATION & DENSITY MATRIX"));

  const eqLine = make("div", "qv-math-eq");
  eqLine.setAttribute("role", "group");
  eqLine.setAttribute("aria-label", "State equation terms");

  const makeTermBtn = (id: MathTermId, text: string): HTMLButtonElement => {
    const b = make("button", "qv-math-term", text);
    b.type = "button";
    b.dataset.term = id;
    return b;
  };

  const cosBtn = makeTermBtn("cos", "cos(θ/2)");
  const phaseBtn = makeTermBtn("phase", "e^{iφ}");
  const sinBtn = makeTermBtn("sin", "sin(θ/2)");

  eqLine.append(
    make("span", "qv-math-eq__static", "|ψ⟩ = "),
    cosBtn,
    make("span", "qv-math-eq__static", "|0⟩ + "),
    phaseBtn,
    make("span", "qv-math-eq__static", "·"),
    sinBtn,
    make("span", "qv-math-eq__static", "|1⟩"),
  );

  const rhoWrap = make("div", "qv-rho-live");
  const rhoLabel = make("span", "qv-rho-live__label", "ρ =");
  const rhoGrid = make("div", "qv-rho-live__grid");
  const r00 = make("div", "qv-rho-live__cell", "1.000");
  const r01 = make("div", "qv-rho-live__cell", "0.000");
  const r10 = make("div", "qv-rho-live__cell", "0.000");
  const r11 = make("div", "qv-rho-live__cell", "0.000");
  rhoGrid.append(r00, r01, r10, r11);
  rhoWrap.append(rhoLabel, rhoGrid);

  const termNote = make("p", "qv-math-card__note");
  const angleCue = make("div", "qv-math-card__cue");

  let activeTerm: MathTermId = "cos";
  let lastSnap: AppStateSnapshot | null = null;

  const fmtComplex = (re: number, im: number): string => {
    const r = Math.abs(re) < 0.0005 ? 0 : re;
    const i = Math.abs(im) < 0.0005 ? 0 : im;
    if (i === 0) return r.toFixed(3);
    const sign = i >= 0 ? "+" : "−";
    return r.toFixed(2) + sign + Math.abs(i).toFixed(2) + "i";
  };

  const renderTermHighlight = (term: MathTermId): void => {
    activeTerm = term;
    for (const btn of [cosBtn, phaseBtn, sinBtn]) {
      btn.classList.toggle("is-active", btn.dataset.term === term);
    }
    r00.classList.toggle("is-hl", term === "cos");
    r01.classList.toggle("is-hl", term === "phase");
    r10.classList.toggle("is-hl", term === "phase");
    r11.classList.toggle("is-hl", term === "sin");

    const thetaDeg = lastSnap ? Math.round((lastSnap.theta * 180) / Math.PI) : 0;
    const phiDeg = lastSnap ? Math.round((lastSnap.phi * 180) / Math.PI) : 0;
    const cosVal = lastSnap ? Math.cos(lastSnap.theta / 2) : 1;
    const sinVal = lastSnap ? Math.sin(lastSnap.theta / 2) : 0;

    if (term === "cos") {
      termNote.textContent =
        "cos(θ/2) sets the |0⟩ amplitude. Squaring it gives top-left entry ρ₀₀ = P(0).";
      angleCue.textContent =
        "Active arc: polar θ = " + thetaDeg + "° · cos(θ/2) = " + cosVal.toFixed(3);
    } else if (term === "phase") {
      termNote.textContent =
        "e^{iφ} encodes relative phase and drives off-diagonal coherence ρ₀₁ & ρ₁₀.";
      angleCue.textContent =
        "Active arc: azimuth φ = " +
        phiDeg +
        "° · e^{iφ} = " +
        fmtComplex(Math.cos(lastSnap?.phi ?? 0), Math.sin(lastSnap?.phi ?? 0));
    } else {
      termNote.textContent =
        "sin(θ/2) sets the |1⟩ amplitude magnitude. Squaring it gives bottom-right entry ρ₁₁ = P(1).";
      angleCue.textContent =
        "Active arc: polar θ = " + thetaDeg + "° · sin(θ/2) = " + sinVal.toFixed(3);
    }
  };

  for (const btn of [cosBtn, phaseBtn, sinBtn]) {
    const id = btn.dataset.term as MathTermId;
    btn.addEventListener("pointerenter", () => renderTermHighlight(id));
    btn.addEventListener("click", () => {
      renderTermHighlight(id);
      actions.pulseControl(id === "phase" ? "phi" : "theta");
    });
  }

  eqCard.append(eqLine, rhoWrap, angleCue, termNote);

  const gateCard = make("div", "qv-math-card");
  gateCard.append(make("span", "qv-guide-widget__kicker", "GATE SANDBOX"));

  const gateTabs = make("div", "qv-gate-sandbox__tabs");
  const gateTitle = make("div", "qv-gate-sandbox__title");
  const gateAxis = make("div", "qv-gate-sandbox__axis");
  const gateMat = make("div", "qv-gate-sandbox__matrix");
  const gateNote = make("p", "qv-math-card__note");
  const applyBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Apply H to Sphere");
  applyBtn.type = "button";

  let selectedGate: GateInfo = GATE_INFO[0];
  const gateBtns: HTMLButtonElement[] = [];

  const renderGate = (info: GateInfo): void => {
    selectedGate = info;
    for (const b of gateBtns) b.classList.toggle("is-active", b.textContent === info.name);
    gateTitle.textContent = info.title;
    gateAxis.textContent = info.axis;
    gateNote.textContent = info.note;
    applyBtn.textContent = "Apply " + info.name + " to Sphere";
    gateMat.replaceChildren(
      make("span", "qv-gate-sandbox__cell", info.matrix[0][0]),
      make("span", "qv-gate-sandbox__cell", info.matrix[0][1]),
      make("span", "qv-gate-sandbox__cell", info.matrix[1][0]),
      make("span", "qv-gate-sandbox__cell", info.matrix[1][1]),
    );
  };

  for (const info of GATE_INFO) {
    const b = make("button", "qv-gate-sandbox__btn", info.name);
    b.type = "button";
    b.addEventListener("click", () => renderGate(info));
    gateBtns.push(b);
    gateTabs.append(b);
  }

  applyBtn.addEventListener("click", () => {
    actions.applyGate(selectedGate.name);
    actions.pulseControl(selectedGate.name);
  });

  renderGate(GATE_INFO[0]);
  renderTermHighlight("cos");

  const gateMeta = make("div", "qv-gate-sandbox__meta");
  gateMeta.append(gateTitle, gateAxis);
  const gateBody = make("div", "qv-gate-sandbox__body");
  gateBody.append(gateMat, gateMeta);
  gateCard.append(gateTabs, gateBody, gateNote, applyBtn);

  wrap.append(eqCard, gateCard);

  return {
    element: wrap,
    update(snap: AppStateSnapshot) {
      lastSnap = snap;
      const [x, y, z] = snap.bloch;
      const p0 = (1 + z) / 2;
      const p1 = (1 - z) / 2;
      r00.textContent = p0.toFixed(3);
      r11.textContent = p1.toFixed(3);
      r01.textContent = fmtComplex(x / 2, -y / 2);
      r10.textContent = fmtComplex(x / 2, y / 2);
      renderTermHighlight(activeTerm);
    },
  };
}

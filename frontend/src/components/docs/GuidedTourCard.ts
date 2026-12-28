import { make } from "../../dom";
import type { SceneLayers } from "../../scene/BlochScene";
import type { DocsActions } from "./StateChip";

interface TourStep {
  readonly num: number;
  readonly title: string;
  readonly badge: string;
  readonly thetaDeg: number;
  readonly phiDeg: number;
  readonly tUs: number;
  readonly layers: Partial<SceneLayers>;
  readonly body: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    num: 1,
    title: "Pure States on the Surface",
    badge: "|0⟩ · r = 1.00",
    thetaDeg: 0,
    phiDeg: 0,
    tUs: 0,
    layers: { wireframe: true, equator: true, projection: true },
    body: "Every noise-free single-qubit state has length |r| = 1 and sits right on the frosted sphere surface. At the North Pole |0⟩, measuring always yields 0.",
  },
  {
    num: 2,
    title: "Superposition on the Equator",
    badge: "|+⟩ · 50 / 50",
    thetaDeg: 90,
    phiDeg: 0,
    tUs: 0,
    layers: { equator: true, projection: true, trail: true },
    body: "Tilting θ to 90° lands on the equator. Height z = 0 means P(0) = 50% and P(1) = 50%—an equal superposition before measurement.",
  },
  {
    num: 3,
    title: "Phase Rotation φ",
    badge: "|+i⟩ · φ = 90°",
    thetaDeg: 90,
    phiDeg: 90,
    tUs: 0,
    layers: { equator: true, projection: true, trail: true },
    body: "Sweeping longitude φ around the equator leaves Z-basis odds at 50/50, yet rotates the relative phase—the exact quantity quantum interference depends on.",
  },
  {
    num: 4,
    title: "Noisy Mixed States Inside",
    badge: "t = 75 µs · r < 1",
    thetaDeg: 90,
    phiDeg: 45,
    tUs: 75,
    layers: { ghost: true, projection: true },
    body: "Real hardware loses coherence over time. The purple vector shrinks inside the sphere (Tr ρ² < 1), while the faint teal ghost marks the ideal noise-free state.",
  },
];

interface LandmarkCard {
  readonly id: string;
  readonly ket: string;
  readonly label: string;
  readonly detail: string;
  readonly thetaDeg: number;
  readonly phiDeg: number;
}

const LANDMARKS: readonly LandmarkCard[] = [
  {
    id: "north",
    ket: "|0⟩",
    label: "North Pole",
    detail: "z = +1 · 100% chance of 0",
    thetaDeg: 0,
    phiDeg: 0,
  },
  {
    id: "equator",
    ket: "|+⟩",
    label: "Equator",
    detail: "z = 0 · 50/50 superposition",
    thetaDeg: 90,
    phiDeg: 0,
  },
  {
    id: "south",
    ket: "|1⟩",
    label: "South Pole",
    detail: "z = −1 · 100% chance of 1",
    thetaDeg: 180,
    phiDeg: 0,
  },
];

/** 4-Step Guided Tour stepper + clickable North Pole / Equator / South Pole landmark cards. */
export function buildGuidedTourCard(actions: DocsActions): HTMLElement {
  const wrap = make("div", "qv-guide-widget");

  const header = make("div", "qv-guide-widget__head");
  header.append(make("span", "qv-guide-widget__kicker", "4-STEP GUIDED TOUR"));
  const badge = make("span", "qv-guide-widget__badge");
  header.append(badge);

  const pills = make("div", "qv-guide-widget__steps");
  pills.setAttribute("role", "tablist");
  pills.setAttribute("aria-label", "Guided tour steps");

  const titleEl = make("h4", "qv-guide-widget__title");
  const bodyEl = make("p", "qv-guide-widget__body");

  const footer = make("div", "qv-guide-widget__foot");
  const prevBtn = make("button", "qv-btn qv-btn--sm", "← Prev");
  prevBtn.type = "button";
  const nextBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Next →");
  nextBtn.type = "button";
  footer.append(prevBtn, nextBtn);

  let active = 0;
  const pillButtons: HTMLButtonElement[] = [];

  const renderStep = (index: number, animateSphere: boolean): void => {
    active = (index + TOUR_STEPS.length) % TOUR_STEPS.length;
    const step = TOUR_STEPS[active];
    badge.textContent = step.badge;
    titleEl.textContent = step.num + ". " + step.title;
    bodyEl.textContent = step.body;
    nextBtn.textContent = active === TOUR_STEPS.length - 1 ? "Restart ↺" : "Next →";

    pillButtons.forEach((btn, i) => {
      const on = i === active;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });

    if (animateSphere) {
      for (const [k, v] of Object.entries(step.layers)) {
        if (typeof v === "boolean") actions.setLayer(k as keyof SceneLayers, v);
      }
      actions.loadState(
        step.thetaDeg,
        step.phiDeg,
        step.tUs,
        "Tour " + step.num + "/4: " + step.title,
      );
      actions.pulseControl(step.tUs > 0 ? "noise" : "theta");
    }
  };

  TOUR_STEPS.forEach((step, idx) => {
    const btn = make("button", "qv-guide-widget__pill", String(step.num));
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-label", "Step " + step.num + ": " + step.title);
    btn.addEventListener("click", () => renderStep(idx, true));
    pillButtons.push(btn);
    pills.append(btn);
  });

  prevBtn.addEventListener("click", () => renderStep(active - 1, true));
  nextBtn.addEventListener("click", () => renderStep(active + 1, true));

  renderStep(0, false);

  const landmarksHead = make(
    "p",
    "qv-guide-widget__sub",
    "Click a landmark to snap the 3D sphere:",
  );
  const landmarksGrid = make("div", "qv-landmarks");
  const landmarkButtons: HTMLButtonElement[] = [];

  for (const lm of LANDMARKS) {
    const card = make("button", "qv-landmark");
    card.type = "button";
    card.append(
      make("span", "qv-landmark__ket", lm.ket),
      make("span", "qv-landmark__label", lm.label),
      make("span", "qv-landmark__detail", lm.detail),
    );
    card.addEventListener("click", () => {
      for (const b of landmarkButtons) b.classList.toggle("is-active", b === card);
      actions.loadState(lm.thetaDeg, lm.phiDeg, 0, "Landmark: " + lm.label + " " + lm.ket);
      actions.pulseControl("theta");
    });
    landmarkButtons.push(card);
    landmarksGrid.append(card);
  }

  wrap.append(header, pills, titleEl, bodyEl, footer, landmarksHead, landmarksGrid);
  return wrap;
}

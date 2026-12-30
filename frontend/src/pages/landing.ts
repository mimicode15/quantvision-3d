import "../styles/landing.css";
import {
  attachMagnet,
  attachVellumSpotlight,
  createAccordionGallery,
  createBrandMark,
  createDepthCarousel,
  createDominoHeading,
  createHeroSphere,
  createTextRevealBand,
  type AccordionItem,
  type CarouselSlide,
  type RevealPrinciple,
} from "../components/LandingInteractive";
import { enrichWithQuantumTerms, quantumTerm } from "../components/QuantumTerm";
import { GITHUB_URL } from "../content/links";
import { make } from "../dom";

const BRAND_MARK_SVG = `
<svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1" y="1" width="24" height="24" rx="3" fill="#F7F4EC" stroke="#181816" stroke-width="1.2"/>
  <circle cx="13" cy="13" r="8" stroke="#3A827D" stroke-width="1.15"/>
  <ellipse cx="13" cy="13" rx="8" ry="2.7" stroke="rgba(58,130,125,0.55)" stroke-width="0.95"/>
  <line x1="13" y1="13" x2="18.2" y2="7.8" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/>
  <circle cx="13" cy="13" r="1.4" fill="#181816"/>
</svg>`;

const QUBIT_ITEMS: readonly AccordionItem[] = [
  {
    num: "01",
    tag: "STATE",
    title: "Superposition",
    desc: "Before measurement, a qubit sits in a continuous blend of |0⟩ and |1⟩. Its polar angle θ on the sphere sets the exact odds of each outcome.",
    artSrc: "/brand/card-01.png",
    svg: `<svg viewBox="0 0 220 120" fill="none">
      <circle cx="110" cy="60" r="44" stroke="#3A827D" stroke-width="1.25"/>
      <ellipse cx="110" cy="60" rx="44" ry="13" fill="rgba(58,130,125,0.08)" stroke="rgba(58,130,125,0.55)" stroke-width="1"/>
      <line x1="110" y1="10" x2="110" y2="110" stroke="rgba(24,24,22,0.28)" stroke-width="1"/>
      <line x1="110" y1="60" x2="142" y2="30" stroke="#7C63D8" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="142" cy="30" r="4" fill="#7C63D8"/>
      <circle cx="110" cy="60" r="2.4" fill="#181816"/>
    </svg>`,
  },
  {
    num: "02",
    tag: "COLLAPSE",
    title: "Measurement",
    desc: "Observing the qubit forces a definite 0 or 1 according to cos²(θ/2) and sin²(θ/2). Once collapsed, the state vector snaps directly to that pole.",
    artSrc: "/brand/card-02.png",
    svg: `<svg viewBox="0 0 220 120" fill="none">
      <circle cx="110" cy="60" r="44" stroke="#3A827D" stroke-width="1.2"/>
      <line x1="110" y1="60" x2="142" y2="36" stroke="rgba(24,24,22,0.32)" stroke-width="1.4" stroke-dasharray="3 3"/>
      <line x1="110" y1="60" x2="110" y2="16" stroke="#7C63D8" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="110" cy="16" r="4.2" fill="#7C63D8"/>
      <circle cx="110" cy="60" r="2.4" fill="#181816"/>
      <text x="128" y="22" font-family="Times New Roman, Times, serif" font-size="13" fill="#181816">|0⟩</text>
    </svg>`,
  },
  {
    num: "03",
    tag: "PHASE φ",
    title: "Relative Phase",
    desc: "The longitude angle φ around the equator never changes today's Z-basis odds, yet it completely changes how subsequent quantum gates interfere.",
    artSrc: "/brand/card-03.png",
    svg: `<svg viewBox="0 0 220 120" fill="none">
      <ellipse cx="110" cy="64" rx="56" ry="20" stroke="#3A827D" stroke-width="1.25"/>
      <path d="M 110 64 L 164 64 A 54 19 0 0 0 132 47 Z" fill="rgba(124,99,216,0.16)" stroke="#7C63D8" stroke-width="1.6"/>
      <circle cx="110" cy="64" r="2.6" fill="#181816"/>
      <circle cx="132" cy="47" r="3.8" fill="#7C63D8"/>
      <text x="148" y="45" font-family="Times New Roman, Times, serif" font-style="italic" font-size="13" fill="#181816">φ</text>
    </svg>`,
  },
  {
    num: "04",
    tag: "T1 / T2",
    title: "Hardware Decoherence",
    desc: "Real superconducting qubits leak energy (T1) and lose phase coherence (T2). Watch the Bloch vector shrink inward into a mixed state over time.",
    artSrc: "/brand/card-04.png",
    svg: `<svg viewBox="0 0 220 120" fill="none">
      <circle cx="110" cy="60" r="44" stroke="#3A827D" stroke-width="1.2"/>
      <circle cx="110" cy="60" r="24" stroke="rgba(124,99,216,0.45)" stroke-width="1.1" stroke-dasharray="3 3"/>
      <line x1="110" y1="60" x2="128" y2="44" stroke="#7C63D8" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="128" cy="44" r="3.6" fill="#7C63D8"/>
      <circle cx="110" cy="60" r="2.4" fill="#181816"/>
      <text x="150" y="96" font-family="Times New Roman, Times, serif" font-style="italic" font-size="12" fill="#57544D">|r| &lt; 1</text>
    </svg>`,
  },
];

const WORKFLOW_SLIDES: readonly CarouselSlide[] = [
  {
    step: "STEP 01",
    badge: "WEBCAM OR SLIDERS",
    title: "Pinch & Steer",
    text: "Bring your thumb and index finger together to grab the Bloch vector. Move up or down to set polar angle θ, and tilt your wrist to sweep phase φ.",
    svg: `<svg viewBox="0 0 200 84" fill="none">
      <line x1="28" y1="64" x2="172" y2="64" stroke="rgba(24,24,22,0.22)" stroke-width="1"/>
      <path d="M 48 56 Q 100 12 152 44" stroke="#7C63D8" stroke-width="2.2" fill="none"/>
      <circle cx="48" cy="56" r="4" fill="#3A827D"/>
      <circle cx="152" cy="44" r="5" fill="#7C63D8"/>
    </svg>`,
  },
  {
    step: "STEP 02",
    badge: "UNITARY ROTATIONS",
    title: "Apply Quantum Gates",
    text: "Trigger Hadamard, Pauli X/Y/Z, S, and T gates to watch exact unitary rotations animate cleanly across the 3D sphere with live ket notation.",
    svg: `<svg viewBox="0 0 200 84" fill="none">
      <rect x="26" y="24" width="36" height="36" rx="3" stroke="#3A827D" stroke-width="1.25"/>
      <rect x="82" y="24" width="36" height="36" rx="3" fill="rgba(124,99,216,0.1)" stroke="#7C63D8" stroke-width="1.6"/>
      <rect x="138" y="24" width="36" height="36" rx="3" stroke="#3A827D" stroke-width="1.25"/>
      <text x="44" y="47" text-anchor="middle" font-family="Times New Roman, Times, serif" font-size="15" fill="#181816">H</text>
      <text x="100" y="47" text-anchor="middle" font-family="Times New Roman, Times, serif" font-size="15" fill="#7C63D8">X</text>
      <text x="156" y="47" text-anchor="middle" font-family="Times New Roman, Times, serif" font-size="15" fill="#181816">T</text>
    </svg>`,
  },
  {
    step: "STEP 03",
    badge: "BORN RULE",
    title: "Palm to Measure",
    text: "Hold an open palm steady for one second—or press Measure—to collapse the superposition into |0⟩ or |1⟩ sampled directly from the state probabilities.",
    svg: `<svg viewBox="0 0 200 84" fill="none">
      <circle cx="100" cy="42" r="28" stroke="#3A827D" stroke-width="1.25"/>
      <line x1="100" y1="42" x2="100" y2="14" stroke="#7C63D8" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="100" cy="14" r="4" fill="#7C63D8"/>
      <circle cx="100" cy="42" r="2.2" fill="#181816"/>
      <line x1="100" y1="42" x2="124" y2="54" stroke="rgba(24,24,22,0.3)" stroke-width="1.2" stroke-dasharray="3 3"/>
    </svg>`,
  },
  {
    step: "STEP 04",
    badge: "T1 / T2 NOISE",
    title: "Hardware Reality Check",
    text: "Slide time forward to simulate real T1 relaxation and T2 dephasing—verified client-side in TypeScript and cross-checked against our FastAPI NumPy engine.",
    svg: `<svg viewBox="0 0 200 84" fill="none">
      <line x1="24" y1="66" x2="176" y2="66" stroke="rgba(24,24,22,0.24)" stroke-width="1"/>
      <path d="M 28 20 C 66 22, 92 54, 172 62" stroke="#7C63D8" stroke-width="2.2" fill="none"/>
      <circle cx="28" cy="20" r="3.6" fill="#3A827D"/>
      <circle cx="172" cy="62" r="3.6" fill="#7C63D8"/>
    </svg>`,
  },
];

const REVEAL_LINES: readonly RevealPrinciple[] = [
  { before: "Steer a ", em: "single qubit", after: " in real time." },
  { before: "Every gate is a clean ", em: "3D rotation", after: "." },
  { before: "Phase shapes ", em: "interference", after: " before you measure." },
  { before: "Hardware noise shrinks ", em: "purity", after: " into reality." },
];

function link(label: string, href: string, className = "qvl-btn"): HTMLAnchorElement {
  const a = make("a", className, label);
  a.href = href;
  return a;
}

export function mountLanding(root: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;

  const page = make("div", "qvl-page");

  const scrollToSection = (id: string): void => {
    page.querySelector(`#${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---- Top Navigation
  const nav = make("nav", "qvl-nav");
  nav.setAttribute("aria-label", "Primary");
  const navInner = make("div", "qvl-container qvl-nav__inner");

  const brand = link("", "#/", "qvl-brand");
  brand.append(
    createBrandMark("/brand/logo.png", "QuantVision logo", BRAND_MARK_SVG, signal),
    make("span", undefined, "QuantVision"),
  );

  const navLinks = make("div", "qvl-nav__links");
  const mkNavBtn = (label: string, targetId: string): HTMLButtonElement => {
    const btn = make("button", "qvl-nav__link", label);
    btn.type = "button";
    btn.addEventListener("click", () => scrollToSection(targetId), { signal });
    return btn;
  };
  const resourcesNav = link("Resources", "#/resources", "qvl-nav__link");
  const ghNav = link("GitHub", GITHUB_URL, "qvl-nav__link");
  ghNav.target = "_blank";
  ghNav.rel = "noopener noreferrer";
  navLinks.append(
    mkNavBtn("Qubit", "qubit"),
    mkNavBtn("How it works", "how-it-works"),
    resourcesNav,
    ghNav,
  );

  const navActions = make("div", "qvl-nav__actions");
  navActions.append(link("Launch playground", "#/play", "qvl-btn qvl-btn--primary qvl-btn--sm"));

  navInner.append(brand, navLinks, navActions);
  nav.append(navInner);

  // ---- Hero
  const hero = make("header", "qvl-hero");
  const heroContainer = make("div", "qvl-container");
  const heroGrid = make("div", "qvl-hero__grid");

  const heroCopy = make("div", "qvl-hero__copy");
  const heading = createDominoHeading("QUANTVISION", signal);
  const lead = make("p", "qvl-hero__lead");
  lead.append(
    "Steer a single ",
    quantumTerm("qubit", "qubit"),
    " with your hand or mouse, apply ",
    quantumTerm("unitary-gates", "unitary gates"),
    ", and see what real ",
    quantumTerm("decoherence", "T1/T2 hardware decoherence"),
    " does to it.",
  );

  const heroActions = make("div", "qvl-hero__actions");
  const playCta = link("Launch the playground →", "#/play", "qvl-btn qvl-btn--primary qvl-btn--lg");
  const learnBtn = make("button", "qvl-btn qvl-btn--lg", "How it works");
  learnBtn.type = "button";
  learnBtn.addEventListener("click", () => scrollToSection("how-it-works"), { signal });
  attachMagnet(playCta, signal, 4);
  heroActions.append(playCta, learnBtn);

  const heroMeta = make("div", "qvl-hero__meta");
  const addMetric = (label: string, value: string | HTMLElement): void => {
    const cell = make("div");
    const valWrap = make("span", "qvl-metric__value");
    if (typeof value === "string") valWrap.textContent = value;
    else valWrap.append(value);
    cell.append(make("span", "qvl-metric__label", label), valWrap);
    heroMeta.append(cell);
  };
  addMetric("Engine", "TS + FastAPI");
  addMetric("Tracking", quantumTerm("mediapipe", "Local MediaPipe"));
  addMetric("Verification", quantumTerm("qiskit-parity", "Qiskit Parity"));

  heroCopy.append(heading, lead, heroActions, heroMeta);

  const heroVisual = make("div", "qvl-hero__visual");
  heroVisual.append(createHeroSphere(signal));

  heroGrid.append(heroCopy, heroVisual);
  heroContainer.append(heroGrid);
  hero.append(heroContainer);

  // ---- 3D Text Reveal Scroll Band
  const revealBand = createTextRevealBand(REVEAL_LINES, signal);

  // ---- Section 01: Accordion Gallery ("What is a Qubit?")
  const qubitSection = make("section", "qvl-section");
  qubitSection.id = "qubit";
  const qubitContainer = make("div", "qvl-container");
  const qubitHead = make("div", "qvl-section__head");
  const qubitHeadLeft = make("div");
  qubitHeadLeft.append(
    make("p", "qvl-section__kicker", "01 / FUNDAMENTALS"),
    make("h2", "qvl-section__title", "What is a qubit?"),
  );
  qubitHead.append(
    qubitHeadLeft,
    make(
      "p",
      "qvl-section__intro",
      "A classical bit is 0 or 1. A qubit lives on the Bloch sphere—a continuous geometry of amplitude, phase, and real-world noise. Inspect each panel.",
    ),
  );
  const qubitFigBar = make("div", "qvl-fig-bar");
  qubitFigBar.append(
    make("span", undefined, "FIG. 02 — STATE GEOMETRY"),
    make("span", undefined, "04 PANELS"),
  );
  qubitContainer.append(qubitHead, qubitFigBar, createAccordionGallery(QUBIT_ITEMS, signal));
  enrichWithQuantumTerms(qubitContainer, { maxPerTerm: 1 });
  qubitSection.append(qubitContainer);

  // ---- Section 02: Depth Carousel ("How It Works")
  const howSection = make("section", "qvl-section");
  howSection.id = "how-it-works";
  const howContainer = make("div", "qvl-container");
  const howHead = make("div", "qvl-section__head");
  const howHeadLeft = make("div");
  howHeadLeft.append(
    make("p", "qvl-section__kicker", "02 / INTERACTION"),
    make("h2", "qvl-section__title", "How it works"),
  );
  howHead.append(
    howHeadLeft,
    make(
      "p",
      "qvl-section__intro",
      "Control the Bloch sphere with one hand in front of your webcam—or use the precision sliders and gate buttons with zero camera setup.",
    ),
  );
  const howFigBar = make("div", "qvl-fig-bar");
  howFigBar.append(
    make("span", undefined, "FIG. 03 — CONTROL LOOP"),
    make("span", undefined, "DRAG, CLICK, OR ARROW KEYS"),
  );
  howContainer.append(howHead, howFigBar, createDepthCarousel(WORKFLOW_SLIDES, signal));
  howSection.append(howContainer);

  // ---- Section 03: Built in the Open
  const openSection = make("section", "qvl-section");
  openSection.id = "open";
  const openContainer = make("div", "qvl-container");
  const openHead = make("div", "qvl-section__head");
  const openHeadLeft = make("div");
  openHeadLeft.append(
    make("p", "qvl-section__kicker", "03 / ARCHITECTURE"),
    make("h2", "qvl-section__title", "Built in the open"),
  );
  openHead.append(
    openHeadLeft,
    make(
      "p",
      "qvl-section__intro",
      "Every client-side state evolution is cross-checked against a reference NumPy backend and verified against Qiskit in automated tests.",
    ),
  );

  const specGrid = make("div", "qvl-spec-grid");
  const specs = [
    {
      index: "01",
      title: "Browser-native 3D & vision",
      text: "Three.js renders the Bloch sphere while MediaPipe Tasks Vision tracks hand landmarks locally—no video frames ever leave your device.",
    },
    {
      index: "02",
      title: "FastAPI + NumPy parity",
      text: "A Python FastAPI service mirrors the TypeScript math engine for T1/T2 Kraus-channel decoherence so client and server stay locked in sync.",
    },
    {
      index: "03",
      title: "Qiskit-tested fixtures",
      text: "Shared JSON fixtures and pytest suites validate gate rotations and density-matrix evolution directly against Qiskit reference outputs.",
    },
  ];
  for (const s of specs) {
    const cell = make("article", "qvl-spec-cell");
    cell.append(
      make("span", "qvl-spec-cell__index", s.index),
      make("h3", "qvl-spec-cell__title", s.title),
      make("p", "qvl-spec-cell__text", s.text),
    );
    attachVellumSpotlight(cell, signal, "teal");
    specGrid.append(cell);
  }

  const openActions = make("div", "qvl-open-actions");
  const repoLink = link("View source on GitHub ↗", GITHUB_URL, "qvl-btn");
  repoLink.target = "_blank";
  repoLink.rel = "noopener noreferrer";
  openActions.append(repoLink, link("Open the playground →", "#/play", "qvl-btn qvl-btn--primary"));

  openContainer.append(openHead, specGrid, openActions);
  openSection.append(openContainer);

  // ---- Footer
  const footer = make("footer", "qvl-footer");
  const footerInner = make("div", "qvl-container qvl-footer__inner");
  const footerGuides = make("nav", "qvl-footer__guides");
  footerGuides.setAttribute("aria-label", "Static guides");
  footerGuides.append(
    link("Bloch Sphere Guide", "/bloch-sphere/", "qvl-footer__guide-link"),
    link("For Teachers", "/teachers/", "qvl-footer__guide-link"),
    link("Glossary", "/glossary/", "qvl-footer__guide-link"),
  );
  footerInner.append(
    make(
      "p",
      "qvl-footer__note",
      "QuantVision models a single qubit. Multi-qubit entanglement requires two or more qubits and is outside the Bloch sphere representation.",
    ),
    footerGuides,
    link("Launch playground", "#/play", "qvl-btn qvl-btn--sm"),
  );
  footer.append(footerInner);

  page.append(nav, hero, revealBand, qubitSection, howSection, openSection, footer);
  root.append(page);

  return () => {
    controller.abort();
    page.remove();
  };
}

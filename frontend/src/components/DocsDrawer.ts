import type { AppStateSnapshot, GestureTelemetry } from "../app";
import { DEEP_DIVE_TABS, DOC_SECTIONS, GLOSSARY_TERMS, type Block } from "../content/docs";
import { make } from "../dom";
import { clampT2 } from "../math/decoherence";
import {
  CAMERA_CHIP_SPECS,
  createStateChip,
  enrichTextWithChips,
  type DocsActions,
} from "./docs/StateChip";
import { DocsCommandSearch } from "./docs/DocsCommandSearch";
import { buildGuidedTourCard } from "./docs/GuidedTourCard";
import { buildLiveMathExplorer, type LiveMathExplorerHandle } from "./docs/LiveMathExplorer";
import type { KatexLike } from "./MathHUD";
import { enrichWithQuantumTerms } from "./QuantumTerm";

const loadKatex = async (): Promise<KatexLike> => {
  const { render } = await import("katex");
  return { render };
};

const FOCUSABLE = 'button, a[href], input, [tabindex]:not([tabindex="-1"])';

const NOOP_ACTIONS: DocsActions = {
  loadState: () => {},
  applyGate: () => {},
  setCamera: () => {},
  setLayer: () => {},
  setNoise: () => {},
  measureNow: () => {},
  pulseControl: () => {},
};

export interface DocsDrawerOptions {
  loader?: () => Promise<KatexLike>;
  onLoadState?: (thetaDeg: number, phiDeg: number, tUs?: number, note?: string) => void;
  actions?: Partial<DocsActions>;
}

interface TabDef {
  readonly id: string;
  readonly label: string;
}

const TABS: readonly TabDef[] = [
  { id: "hands", label: "Hand controls" },
  { id: "sphere", label: "What you are looking at" },
  { id: "math", label: "The math" },
  { id: "noise", label: "Hardware" },
  { id: "glossary", label: "Glossary" },
];

/** Live two-way Field Guide drawer synced at 60fps with the 3D Bloch sphere and left controls. */
export class DocsDrawer {
  readonly element: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly widthButton: HTMLButtonElement;
  private readonly searchInput: HTMLInputElement;
  private readonly commandSearch: DocsCommandSearch;
  private readonly body: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly loader: () => Promise<KatexLike>;
  private readonly actions: DocsActions;

  private opener: HTMLElement | null = null;
  private rendered = false;
  private wide = false;
  private activeTabIdx = 0;
  private navButtons: HTMLButtonElement[] = [];
  private navIndicator: HTMLElement | null = null;
  private tabPanels = new Map<string, HTMLElement>();

  // Live two-way sync elements
  private statusText!: HTMLElement;
  private pillTheta!: HTMLElement;
  private pillPhi!: HTMLElement;
  private pillP0!: HTMLElement;
  private pillPurity!: HTMLElement;
  private mathExplorer: LiveMathExplorerHandle | null = null;

  // Tab 1: Gesture simulator & live tracker elements
  private gestureModeBadge: HTMLElement | null = null;
  private pinchFill: HTMLElement | null = null;
  private tiltFill: HTMLElement | null = null;
  private palmFill: HTMLElement | null = null;
  private gestureThetaInput: HTMLInputElement | null = null;
  private gesturePhiInput: HTMLInputElement | null = null;
  private gestureThetaOut: HTMLElement | null = null;
  private gesturePhiOut: HTMLElement | null = null;

  // Tab 4: Hardware decoherence demo elements
  private hwTInput: HTMLInputElement | null = null;
  private hwT1Input: HTMLInputElement | null = null;
  private hwT2Input: HTMLInputElement | null = null;
  private hwTOut: HTMLElement | null = null;
  private hwT1Out: HTMLElement | null = null;
  private hwT2Out: HTMLElement | null = null;
  private hwPurityBar: HTMLElement | null = null;
  private hwPurityText: HTMLElement | null = null;

  private lastSnap: AppStateSnapshot | null = null;

  constructor(optionsOrLoader?: DocsDrawerOptions | (() => Promise<KatexLike>)) {
    if (typeof optionsOrLoader === "function") {
      this.loader = optionsOrLoader;
      this.actions = NOOP_ACTIONS;
    } else {
      this.loader = optionsOrLoader?.loader ?? loadKatex;
      this.actions = {
        ...NOOP_ACTIONS,
        ...(optionsOrLoader?.onLoadState ? { loadState: optionsOrLoader.onLoadState } : {}),
        ...(optionsOrLoader?.actions ?? {}),
      };
    }

    this.element = make("div", "qv-drawer");
    this.element.hidden = true;

    const backdrop = make("div", "qv-drawer__backdrop");
    backdrop.addEventListener("click", () => this.close());

    this.panel = make("aside", "qv-drawer__panel");
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.setAttribute("aria-labelledby", "qv-docs-title");

    // Header: Field Guide + Expand/Compact width toggle + Close
    const head = make("div", "qv-drawer__head");
    const title = make("h2", undefined, "Field Guide");
    title.id = "qv-docs-title";

    const headControls = make("div", "qv-drawer__head-actions");
    this.widthButton = make("button", "qv-btn qv-drawer__width", "Expand ↔");
    this.widthButton.type = "button";
    this.widthButton.setAttribute("aria-pressed", "false");
    this.widthButton.addEventListener("click", () => this.toggleWidth());

    this.closeButton = make("button", "qv-btn qv-drawer__close", "Close");
    this.closeButton.type = "button";
    this.closeButton.addEventListener("click", () => this.close());
    headControls.append(this.widthButton, this.closeButton);
    head.append(title, headControls);

    // Search bar + floating ⌘K Command Palette
    const searchWrap = make("div", "qv-drawer__search");
    this.searchInput = make("input", "qv-drawer__input");
    this.searchInput.type = "search";
    this.searchInput.placeholder = "Search concepts, gates, or glossary terms… (⌘K)";
    this.searchInput.setAttribute("aria-label", "Search Field Guide and commands");

    this.commandSearch = new DocsCommandSearch({
      input: this.searchInput,
      actions: this.actions,
      onJumpToTab: (tabId) => {
        const idx = TABS.findIndex((t) => t.id === tabId);
        if (idx >= 0) this.selectTab(idx, true);
      },
    });
    searchWrap.append(this.searchInput, this.commandSearch.dropdown);

    // Sticky spring-animated tab bar + 2px violet reading progress bar
    const navWrap = make("div", "qv-drawer__navwrap");
    const nav = make("nav", "qv-drawer__nav qv-pillbar");
    nav.setAttribute("aria-label", "Field Guide tabs");
    nav.setAttribute("role", "tablist");
    this.navIndicator = make("span", "qv-pillbar__indicator");
    this.navIndicator.setAttribute("aria-hidden", "true");
    nav.append(this.navIndicator);

    TABS.forEach((tab, idx) => {
      const btn = make("button", "qv-pillbar__btn", tab.label);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.classList.toggle("is-active", idx === 0);
      btn.setAttribute("aria-selected", String(idx === 0));
      btn.addEventListener("click", () => this.selectTab(idx, true));
      this.navButtons.push(btn);
      nav.append(btn);
    });

    const progressTrack = make("div", "qv-drawer__progress");
    progressTrack.setAttribute("aria-hidden", "true");
    this.progressFill = make("div", "qv-drawer__progress-fill");
    progressTrack.append(this.progressFill);
    navWrap.append(nav, progressTrack);

    // Body with scroll progress tracking
    this.body = make("div", "qv-drawer__body");
    this.body.addEventListener("scroll", () => this.updateReadingProgress(), { passive: true });

    // Live contextual status banner
    this.body.append(this.buildLiveStatusBanner());

    this.panel.append(head, searchWrap, navWrap, this.body);
    this.element.append(backdrop, this.panel);
    this.element.addEventListener("keydown", (event) => this.onKey(event));
    window.addEventListener("keydown", (event) => this.onGlobalKey(event));
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(opener?: HTMLElement | null): void {
    this.opener = opener ?? (document.activeElement as HTMLElement | null);
    if (!this.rendered) {
      this.rendered = true;
      this.buildContent();
    }
    this.element.hidden = false;
    requestAnimationFrame(() => {
      this.element.classList.add("qv-drawer--open");
      this.moveNavIndicator(this.navButtons[this.activeTabIdx]);
      this.updateReadingProgress();
    });
    if (this.lastSnap) this.updateState(this.lastSnap);
    this.closeButton.focus();
  }

  close(): void {
    if (this.element.hidden) return;
    this.commandSearch.close();
    this.element.classList.remove("qv-drawer--open");
    this.element.hidden = true;
    this.opener?.focus();
    this.opener = null;
  }

  toggleWidth(): void {
    this.wide = !this.wide;
    this.panel.classList.toggle("qv-drawer__panel--wide", this.wide);
    this.widthButton.textContent = this.wide ? "Compact ↔" : "Expand ↔";
    this.widthButton.setAttribute("aria-pressed", String(this.wide));
    requestAnimationFrame(() => this.moveNavIndicator(this.navButtons[this.activeTabIdx]));
  }

  selectTabById(tabId: string): void {
    const idx = TABS.findIndex((t) => t.id === tabId);
    if (idx >= 0) this.selectTab(idx, false);
  }

  /** Called at 60fps whenever the central qubit state changes. */
  updateState(snap: AppStateSnapshot): void {
    this.lastSnap = snap;
    const thetaDeg = Math.round((snap.theta * 180) / Math.PI);
    const phiDeg = Math.round(((((snap.phi * 180) / Math.PI) % 360) + 360) % 360);
    const p0Pct = Math.round(snap.p0 * 100);
    const p1Pct = Math.round(snap.p1 * 100);

    this.pillTheta.textContent = "θ " + thetaDeg + "°";
    this.pillPhi.textContent = "φ " + phiDeg + "°";
    this.pillP0.textContent = "P(0) " + p0Pct + "%";
    this.pillPurity.textContent = "Tr ρ² " + snap.purity.toFixed(2);

    if (snap.mixed) {
      this.statusText.textContent =
        "Mixed interior state (Tr ρ² = " +
        snap.purity.toFixed(2) +
        ") — coherence shrinking under T₁/T₂ noise.";
    } else if (thetaDeg <= 4) {
      this.statusText.textContent = "Pinned at North Pole |0⟩ — 100% probability of measuring 0.";
    } else if (thetaDeg >= 176) {
      this.statusText.textContent = "Pinned at South Pole |1⟩ — 100% probability of measuring 1.";
    } else if (Math.abs(thetaDeg - 90) <= 6) {
      this.statusText.textContent =
        "In superposition near the equator (φ = " + phiDeg + "°) — 50/50 collapse odds.";
    } else {
      this.statusText.textContent =
        "Pure superposition on the surface — " + p0Pct + "% chance of |0⟩, " + p1Pct + "% of |1⟩.";
    }

    this.mathExplorer?.update(snap);

    if (this.gestureThetaInput && this.gestureThetaOut) {
      this.gestureThetaInput.value = String(thetaDeg);
      this.gestureThetaOut.textContent = thetaDeg + "°";
    }
    if (this.gesturePhiInput && this.gesturePhiOut) {
      this.gesturePhiInput.value = String(phiDeg);
      this.gesturePhiOut.textContent = phiDeg + "°";
    }

    if (
      this.hwTInput &&
      this.hwTOut &&
      this.hwT1Input &&
      this.hwT1Out &&
      this.hwT2Input &&
      this.hwT2Out
    ) {
      this.hwTInput.value = String(Math.round(snap.noise.t));
      this.hwTOut.textContent = Math.round(snap.noise.t) + " µs";
      this.hwT1Input.value = String(Math.round(snap.noise.t1));
      this.hwT1Out.textContent = Math.round(snap.noise.t1) + " µs";
      const maxT2 = Math.min(600, Math.round(snap.noise.t1 * 2));
      this.hwT2Input.max = String(maxT2);
      const t2 = Math.round(clampT2(snap.noise.t2, snap.noise.t1));
      this.hwT2Input.value = String(t2);
      this.hwT2Out.textContent = t2 + " µs";
    }
    if (this.hwPurityBar && this.hwPurityText) {
      const rLen = Math.hypot(snap.bloch[0], snap.bloch[1], snap.bloch[2]);
      const pct = Math.max(0, Math.min(100, ((snap.purity - 0.5) / 0.5) * 100));
      this.hwPurityBar.style.width = pct.toFixed(1) + "%";
      this.hwPurityText.textContent =
        "|r| = " + rLen.toFixed(3) + " · Tr ρ² = " + snap.purity.toFixed(3);
    }
  }

  /** Called by the MediaPipe gesture pipeline to light up the Hand Controls live gauges. */
  updateGesture(telemetry: GestureTelemetry): void {
    if (!this.gestureModeBadge || !this.pinchFill || !this.tiltFill || !this.palmFill) return;
    if (!telemetry.active) {
      this.gestureModeBadge.textContent = "Preview mode";
      this.gestureModeBadge.classList.remove("is-live");
      this.pinchFill.style.width = "0%";
      this.tiltFill.style.width = "0%";
      this.palmFill.style.width = "0%";
      return;
    }
    this.gestureModeBadge.textContent = "Camera live · " + telemetry.kind;
    this.gestureModeBadge.classList.add("is-live");
    const pinchPct = Math.max(0, Math.min(100, (1 - telemetry.pinchRatio) * 120));
    const isPinch = telemetry.kind === "pinch";
    this.pinchFill.style.width =
      (isPinch ? Math.max(45, pinchPct) : pinchPct * 0.4).toFixed(0) + "%";
    this.tiltFill.style.width = (isPinch ? 72 : 12) + "%";
    this.palmFill.style.width =
      Math.round(Math.max(0, Math.min(1, telemetry.palmHold)) * 100) + "%";
  }

  private buildLiveStatusBanner(): HTMLElement {
    const card = make("div", "qv-live-banner");
    card.setAttribute("aria-live", "polite");
    const head = make("div", "qv-live-banner__head");
    const dot = make("span", "qv-live-banner__dot");
    dot.setAttribute("aria-hidden", "true");
    head.append(dot, make("span", "qv-live-banner__label", "LIVE QUBIT TELEMETRY"));

    this.statusText = make(
      "p",
      "qv-live-banner__text",
      "Pinned at North Pole |0⟩ — 100% probability of measuring 0.",
    );

    const pills = make("div", "qv-live-banner__pills");
    this.pillTheta = make("span", "qv-live-pill", "θ 0°");
    this.pillPhi = make("span", "qv-live-pill", "φ 0°");
    this.pillP0 = make("span", "qv-live-pill", "P(0) 100%");
    this.pillPurity = make("span", "qv-live-pill", "Tr ρ² 1.00");
    pills.append(this.pillTheta, this.pillPhi, this.pillP0, this.pillPurity);

    card.append(head, this.statusText, pills);
    return card;
  }

  private moveNavIndicator(target?: HTMLButtonElement): void {
    if (!target || !this.navIndicator) return;
    this.navIndicator.style.width = target.offsetWidth + "px";
    this.navIndicator.style.transform = "translateX(" + target.offsetLeft + "px)";
  }

  private selectTab(nextIdx: number, scrollTop: boolean): void {
    const prevIdx = this.activeTabIdx;
    const dir = nextIdx >= prevIdx ? "right" : "left";
    this.activeTabIdx = nextIdx;

    this.navButtons.forEach((btn, idx) => {
      const active = idx === nextIdx;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    this.moveNavIndicator(this.navButtons[nextIdx]);

    const activeId = TABS[nextIdx].id;
    for (const [id, panel] of this.tabPanels.entries()) {
      const show = id === activeId;
      panel.hidden = !show;
      panel.classList.remove("is-enter-right", "is-enter-left");
      if (show && nextIdx !== prevIdx) {
        void panel.offsetWidth;
        panel.classList.add(dir === "right" ? "is-enter-right" : "is-enter-left");
      }
    }

    if (scrollTop) this.body.scrollTo({ top: 0, behavior: "smooth" });
    this.updateReadingProgress();
  }

  private updateReadingProgress(): void {
    const maxScroll = this.body.scrollHeight - this.body.clientHeight;
    const pct =
      maxScroll <= 2 ? 100 : Math.min(100, Math.max(0, (this.body.scrollTop / maxScroll) * 100));
    this.progressFill.style.width = pct.toFixed(1) + "%";
  }

  private onGlobalKey(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (this.element.hidden) this.open();
      requestAnimationFrame(() => {
        this.searchInput.focus();
        this.searchInput.select();
      });
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(this.panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (n) => !n.hidden && n.offsetParent !== null,
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private buildContent(): void {
    const mathTargets: { el: HTMLElement; tex: string }[] = [];

    for (const sec of DOC_SECTIONS) {
      const panel = make("section", "qv-doc qv-doc-panel");
      panel.id = "qv-doc-" + sec.id;
      panel.setAttribute("role", "tabpanel");
      panel.hidden = sec.id !== TABS[0].id;

      const h3 = make("h3", "qv-doc__sticky", sec.title);
      panel.append(h3);

      // Embed tab-specific live mini-widgets at the top of each tab
      if (sec.id === "hands") {
        panel.append(this.buildGestureSimulatorCard());
      } else if (sec.id === "sphere") {
        panel.append(buildGuidedTourCard(this.actions));
        panel.append(this.buildCameraChipBar());
      } else if (sec.id === "math") {
        this.mathExplorer = buildLiveMathExplorer(this.actions);
        panel.append(this.mathExplorer.element);
      } else if (sec.id === "noise") {
        panel.append(this.buildHardwareNoiseCard());
      }

      for (const block of sec.blocks) {
        panel.append(this.renderBlock(block, mathTargets));
      }

      if (sec.id === "math") {
        panel.append(this.buildDeepDiveTabs());
      }

      enrichWithQuantumTerms(panel, { maxPerTerm: 1 });
      this.tabPanels.set(sec.id, panel);
      this.body.append(panel);
    }

    // Glossary tab panel
    const glossaryPanel = this.buildGlossary();
    glossaryPanel.hidden = true;
    this.tabPanels.set("glossary", glossaryPanel);
    this.body.append(glossaryPanel);

    void this.loader()
      .then((katex) => {
        for (const { el, tex } of mathTargets) {
          katex.render(tex, el, { displayMode: true, throwOnError: false });
        }
      })
      .catch(() => {
        // Leave plain TeX fallback
      });

    if (this.lastSnap) this.updateState(this.lastSnap);
  }

  private buildGestureSimulatorCard(): HTMLElement {
    const card = make("div", "qv-guide-widget");
    const head = make("div", "qv-guide-widget__head");
    head.append(make("span", "qv-guide-widget__kicker", "GESTURE SIMULATOR & LIVE TRACKER"));
    this.gestureModeBadge = make("span", "qv-guide-widget__badge", "Preview mode");
    head.append(this.gestureModeBadge);

    const makeGaugeRow = (label: string, sub: string): { row: HTMLElement; fill: HTMLElement } => {
      const row = make("div", "qv-gesture-row");
      const top = make("div", "qv-gesture-row__top");
      top.append(
        make("span", "qv-gesture-row__name", label),
        make("span", "qv-gesture-row__sub", sub),
      );
      const track = make("div", "qv-gesture-track");
      const fill = make("div", "qv-gesture-fill");
      track.append(fill);
      row.append(top, track);
      return { row, fill };
    };

    const g1 = makeGaugeRow("Pinch + Vertical Move", "→ Polar θ");
    const g2 = makeGaugeRow("Pinch + Wrist Tilt", "→ Phase φ");
    const g3 = makeGaugeRow("Open Palm (Hold 1s)", "→ Measure");
    this.pinchFill = g1.fill;
    this.tiltFill = g2.fill;
    this.palmFill = g3.fill;

    // Tactile scrubbers so users without a webcam can preview each gesture directly
    const scrubBox = make("div", "qv-gesture-scrub");
    scrubBox.append(
      make("p", "qv-guide-widget__sub", "Scrub to preview hand steering without a webcam:"),
    );

    const tRow = make("div", "qv-row");
    const tLabel = make("label", "qv-row__label", "θ");
    const tInput = make("input", "qv-range");
    tInput.type = "range";
    tInput.min = "0";
    tInput.max = "180";
    tInput.step = "1";
    tInput.value = "0";
    tInput.setAttribute("aria-label", "Preview vertical pinch angle theta");
    const tOut = make("output", "qv-row__value", "0°");
    tRow.append(tLabel, tInput, tOut);

    const pRow = make("div", "qv-row");
    const pLabel = make("label", "qv-row__label", "φ");
    const pInput = make("input", "qv-range");
    pInput.type = "range";
    pInput.min = "0";
    pInput.max = "360";
    pInput.step = "1";
    pInput.value = "0";
    pInput.setAttribute("aria-label", "Preview wrist tilt phase phi");
    const pOut = make("output", "qv-row__value", "0°");
    pRow.append(pLabel, pInput, pOut);

    this.gestureThetaInput = tInput;
    this.gesturePhiInput = pInput;
    this.gestureThetaOut = tOut;
    this.gesturePhiOut = pOut;

    const emitPreview = (which: "theta" | "phi"): void => {
      const th = Number(tInput.value);
      const ph = Number(pInput.value);
      this.actions.loadState(th, ph, this.lastSnap?.noise.t ?? 0, "Gesture preview");
      if (which === "theta") {
        g1.fill.style.width = Math.round((th / 180) * 100) + "%";
        this.actions.pulseControl("theta");
      } else {
        g2.fill.style.width = Math.round((ph / 360) * 100) + "%";
        this.actions.pulseControl("phi");
      }
    };
    tInput.addEventListener("input", () => emitPreview("theta"));
    pInput.addEventListener("input", () => emitPreview("phi"));

    const measureBtn = make(
      "button",
      "qv-btn qv-btn--sm qv-btn--primary",
      "Simulate Open-Palm Measure",
    );
    measureBtn.type = "button";
    measureBtn.addEventListener("click", () => {
      g3.fill.style.width = "100%";
      this.actions.measureNow("gesture preview");
      this.actions.pulseControl("measure");
      setTimeout(() => {
        if (this.palmFill) this.palmFill.style.width = "0%";
      }, 650);
    });

    scrubBox.append(tRow, pRow, measureBtn);
    card.append(head, g1.row, g2.row, g3.row, scrubBox);
    return card;
  }

  private buildCameraChipBar(): HTMLElement {
    const bar = make("div", "qv-cam-chips");
    bar.append(make("span", "qv-cam-chips__label", "Camera angles:"));
    for (const spec of CAMERA_CHIP_SPECS) {
      bar.append(createStateChip(spec, this.actions));
    }
    return bar;
  }

  private buildHardwareNoiseCard(): HTMLElement {
    const card = make("div", "qv-guide-widget");
    const head = make("div", "qv-guide-widget__head");
    head.append(make("span", "qv-guide-widget__kicker", "LIVE DECOHERENCE SANDBOX (T₁ / T₂)"));
    this.hwPurityText = make("span", "qv-guide-widget__badge", "|r| = 1.000 · Tr ρ² = 1.000");
    head.append(this.hwPurityText);

    const makeNoiseSlider = (
      label: string,
      min: number,
      max: number,
      val: number,
      aria: string,
    ): { row: HTMLElement; input: HTMLInputElement; out: HTMLElement } => {
      const row = make("div", "qv-row");
      const lbl = make("span", "qv-row__label", label);
      const input = make("input", "qv-range");
      input.type = "range";
      input.min = String(min);
      input.max = String(max);
      input.step = "1";
      input.value = String(val);
      input.setAttribute("aria-label", aria);
      const out = make("output", "qv-row__value", val + " µs");
      row.append(lbl, input, out);
      return { row, input, out };
    };

    const sT = makeNoiseSlider("t", 0, 300, 0, "Hardware demo elapsed time t");
    const sT1 = makeNoiseSlider("T₁", 5, 300, 100, "Hardware demo T1 relaxation time");
    const sT2 = makeNoiseSlider("T₂", 5, 200, 80, "Hardware demo T2 dephasing time");

    this.hwTInput = sT.input;
    this.hwT1Input = sT1.input;
    this.hwT2Input = sT2.input;
    this.hwTOut = sT.out;
    this.hwT1Out = sT1.out;
    this.hwT2Out = sT2.out;

    const emitNoise = (): void => {
      const t = Number(sT.input.value);
      const t1 = Number(sT1.input.value);
      const t2 = clampT2(Number(sT2.input.value), t1);
      // If currently at |0⟩, tilt to |+⟩ when user drags t > 0 so decay is immediately visible!
      if (t > 0 && this.lastSnap && Math.sin(this.lastSnap.theta) < 1e-3) {
        this.actions.loadState(90, 0, t, "Hardware noise demo");
      } else {
        this.actions.setNoise({ t, t1, t2 });
      }
      this.actions.pulseControl("noise");
    };

    sT.input.addEventListener("input", emitNoise);
    sT1.input.addEventListener("input", emitNoise);
    sT2.input.addEventListener("input", emitNoise);

    const purityTrack = make("div", "qv-gesture-track");
    this.hwPurityBar = make("div", "qv-gesture-fill");
    this.hwPurityBar.style.width = "100%";
    purityTrack.append(this.hwPurityBar);

    const btnRow = make("div", "qv-guide-widget__foot");
    const demoBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Show 80 µs Decay");
    demoBtn.type = "button";
    demoBtn.addEventListener("click", () => {
      this.actions.loadState(90, 0, 80, "Hardware demo: 80 µs");
      this.actions.pulseControl("noise");
    });
    const cleanBtn = make("button", "qv-btn qv-btn--sm", "Restore Pure (t = 0)");
    cleanBtn.type = "button";
    cleanBtn.addEventListener("click", () => {
      this.actions.setNoise({ t: 0 });
      this.actions.pulseControl("noise");
    });
    btnRow.append(demoBtn, cleanBtn);

    card.append(head, sT.row, sT1.row, sT2.row, purityTrack, btnRow);
    return card;
  }

  private buildDeepDiveTabs(): HTMLElement {
    const box = make("div", "qv-tabs");
    const head = make("div", "qv-tabs__head");
    const body = make("p", "qv-tabs__body");
    const copyBtn = make("button", "qv-btn qv-btn--sm", "Copy summary");
    copyBtn.type = "button";

    let activeIdx = 0;
    const tabButtons: HTMLButtonElement[] = [];

    const renderTab = (idx: number): void => {
      activeIdx = idx;
      const tab = DEEP_DIVE_TABS[idx];
      body.textContent = tab.body;
      tabButtons.forEach((b, i) => {
        b.classList.toggle("is-active", i === idx);
        b.setAttribute("aria-selected", String(i === idx));
      });
    };

    const list = make("div", "qv-tabs__list");
    list.setAttribute("role", "tablist");
    DEEP_DIVE_TABS.forEach((tab, idx) => {
      const b = make("button", "qv-tabs__btn", tab.label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => renderTab(idx));
      tabButtons.push(b);
      list.append(b);
    });

    copyBtn.addEventListener("click", () => {
      const text = DEEP_DIVE_TABS[activeIdx].copyText;
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).then(() => {
          copyBtn.textContent = "Copied";
          setTimeout(() => {
            copyBtn.textContent = "Copy summary";
          }, 1400);
        });
      }
    });

    head.append(list, copyBtn);
    renderTab(0);
    box.append(head, body);
    return box;
  }

  private buildGlossary(): HTMLElement {
    const wrap = make("section", "qv-doc qv-doc-panel");
    wrap.id = "qv-doc-glossary";
    wrap.setAttribute("role", "tabpanel");
    wrap.append(make("h3", "qv-doc__sticky", "Beginner glossary (16 core terms)"));

    const list = make("div", "qv-gloss");
    for (const entry of GLOSSARY_TERMS) {
      const details = make("details", "qv-gloss__item");
      const summary = make("summary", "qv-gloss__summary");
      const termSpan = make("span", "qv-gloss__term", entry.term);
      const meta = make("span", "qv-gloss__meta", entry.symbol ?? entry.category);
      summary.append(termSpan, meta);

      const def = make("p", "qv-gloss__def");
      def.append(enrichTextWithChips(entry.definition, this.actions));
      details.append(summary, def);
      list.append(details);
    }
    wrap.append(list);
    return wrap;
  }

  private renderBlock(block: Block, mathTargets: { el: HTMLElement; tex: string }[]): HTMLElement {
    if (block.kind === "p") {
      const p = make("p");
      p.append(enrichTextWithChips(block.text, this.actions));
      return p;
    }
    if (block.kind === "list") {
      const ul = make("ul");
      for (const item of block.items) {
        const li = make("li");
        li.append(enrichTextWithChips(item, this.actions));
        ul.append(li);
      }
      return ul;
    }
    const figure = make("figure", "qv-doc__math");
    const box = make("div", "qv-doc__tex", block.tex);
    mathTargets.push({ el: box, tex: block.tex });
    figure.append(box);
    if (block.caption) figure.append(make("figcaption", undefined, block.caption));
    return figure;
  }
}

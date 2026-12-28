import type { AppHandle } from "../app";
import { make } from "../dom";
import type { DocsDrawer } from "./DocsDrawer";

const STORAGE_KEY = "qv-walkthrough-seen";

interface WalkthroughStep {
  readonly title: string;
  readonly body: string;
  readonly selector: string;
  readonly onEnter?: () => void;
  readonly onLeave?: () => void;
}

export interface WalkthroughOptions {
  root: HTMLElement;
  getApp: () => AppHandle | null;
  drawer: DocsDrawer;
}

/** EconLearn-style visual spotlight walkthrough highlighting each live region of #/play. */
export class SimulatorWalkthrough {
  readonly element: HTMLElement;
  readonly promptPill: HTMLElement;

  private readonly spotlight: HTMLElement;
  private readonly card: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly stepLabel: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly backBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;

  private readonly steps: readonly WalkthroughStep[];
  private activeIndex = -1;
  private raf = 0;

  constructor(private readonly opts: WalkthroughOptions) {
    this.steps = [
      {
        title: "The 3D Bloch Sphere",
        body: "This frosted sphere is the geometry of a single qubit. Drag to orbit, scroll to zoom, or click any cardinal pole dot (|0⟩, |1⟩, |+⟩, |−⟩, |+i⟩, |−i⟩) to snap the purple state needle directly there.",
        selector: ".qv-stage",
        onEnter: () => {
          opts.drawer.close();
          opts.getApp()?.loadPreset(90, 0, 0, "Walkthrough: |+⟩ superposition");
        },
      },
      {
        title: "Live State & Density Matrix",
        body: "Every move updates |ψ⟩, Z-basis collapse odds P(0) and P(1), the 2×2 density matrix ρ, and purity Tr(ρ²) at 60fps.",
        selector: '[data-tour="state"]',
        onEnter: () => {
          opts.drawer.close();
        },
      },
      {
        title: "Angles & Unitary Gates",
        body: "Drag θ and φ directly or hover any gate (X, Y, Z, H, S, T) to preview its dashed geodesic rotation path before clicking. We just applied T (+45° phase).",
        selector: '[data-tour="controls"]',
        onEnter: () => {
          const app = opts.getApp();
          app?.applyGateByName("T");
          app?.pulseControl("T");
        },
      },
      {
        title: "Playback & Preset Scenarios",
        body: "Press Play φ(t) for continuous Larmor precession, step phase by +15°, change playback speed, or load curated teaching scenarios in one click.",
        selector: '[data-tour="playback"]',
      },
      {
        title: "Camera Views & Visual Layers",
        body: "Snap between Isometric, Top Z, Front X, and Side Y viewpoints, or toggle the wireframe, equator, plumb projection, fading phase trail, and noise-free ghost vector.",
        selector: '[data-tour="stagebar"]',
        onEnter: () => {
          opts.getApp()?.setCameraPreset("isometric");
          opts.getApp()?.setLayer("trail", true);
        },
      },
      {
        title: "Real Hardware Decoherence & Measure",
        body: "Real superconducting qubits leak energy (T₁) and lose phase coherence (T₂). Notice the shortened interior vector with its uncertainty halo and teal ideal ghost—or press Measure to collapse to |0⟩ or |1⟩.",
        selector: '[data-tour="reality"]',
        onEnter: () => {
          opts.getApp()?.loadPreset(90, 45, 65, "Walkthrough: 65 µs hardware noise");
        },
        onLeave: () => {
          opts.getApp()?.setNoise({ t: 0 });
        },
      },
      {
        title: "Your Live Field Guide",
        body: "Open the Field Guide anytime (or press ⌘K) for live two-way telemetry, clickable state chips, a 4-step tour, a live density-matrix explorer, and a searchable command palette.",
        selector: ".qv-drawer__panel",
        onEnter: () => {
          opts.drawer.selectTabById("sphere");
          opts.drawer.open();
        },
      },
    ];

    // Main spotlight overlay
    this.element = make("div", "qv-tour");
    this.element.hidden = true;
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-modal", "true");
    this.element.setAttribute("aria-label", "Simulator walkthrough");

    this.spotlight = make("div", "qv-tour__spotlight");
    this.spotlight.setAttribute("aria-hidden", "true");

    this.card = make("div", "qv-tour__card");
    const progress = make("div", "qv-tour__progress");
    this.progressFill = make("div", "qv-tour__progress-fill");
    progress.append(this.progressFill);

    const meta = make("div", "qv-tour__meta");
    this.stepLabel = make("span", "qv-tour__step", "STEP 1 OF 7");
    const skipBtn = make("button", "qv-tour__skip", "Skip");
    skipBtn.type = "button";
    skipBtn.addEventListener("click", () => this.stop());
    meta.append(this.stepLabel, skipBtn);

    this.heading = make("h3", "qv-tour__title");
    this.bodyEl = make("p", "qv-tour__body");

    const actions = make("div", "qv-tour__actions");
    this.backBtn = make("button", "qv-btn qv-btn--sm", "← Back");
    this.backBtn.type = "button";
    this.backBtn.addEventListener("click", () => this.go(this.activeIndex - 1));

    this.nextBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Next →");
    this.nextBtn.type = "button";
    this.nextBtn.addEventListener("click", () => {
      if (this.activeIndex >= this.steps.length - 1) this.stop();
      else this.go(this.activeIndex + 1);
    });
    actions.append(this.backBtn, this.nextBtn);

    this.card.append(progress, meta, this.heading, this.bodyEl, actions);
    this.element.append(this.spotlight, this.card);

    // Non-blocking first-visit editorial prompt pill
    this.promptPill = make("div", "qv-tour-pill");
    const startPillBtn = make(
      "button",
      "qv-tour-pill__start",
      "New here? Take the 7-step Walkthrough →",
    );
    startPillBtn.type = "button";
    startPillBtn.addEventListener("click", () => {
      this.dismissPrompt();
      this.start();
    });
    const dismissPillBtn = make("button", "qv-tour-pill__close", "×");
    dismissPillBtn.type = "button";
    dismissPillBtn.setAttribute("aria-label", "Dismiss walkthrough prompt");
    dismissPillBtn.addEventListener("click", () => this.dismissPrompt());
    this.promptPill.append(startPillBtn, dismissPillBtn);

    if (this.hasSeen()) {
      this.promptPill.hidden = true;
    }

    window.addEventListener("resize", this.onViewportChange);
    window.addEventListener("scroll", this.onViewportChange, true);
    window.addEventListener("keydown", this.onKey);
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  start(): void {
    this.dismissPrompt();
    this.element.hidden = false;
    this.go(0);
  }

  stop(): void {
    if (this.element.hidden) return;
    if (this.activeIndex >= 0) {
      this.steps[this.activeIndex]?.onLeave?.();
    }
    this.activeIndex = -1;
    this.element.hidden = true;
    this.markSeen();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onViewportChange);
    window.removeEventListener("scroll", this.onViewportChange, true);
    window.removeEventListener("keydown", this.onKey);
    this.element.remove();
    this.promptPill.remove();
  }

  private hasSeen(): boolean {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  private markSeen(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }

  private dismissPrompt(): void {
    this.promptPill.hidden = true;
    this.markSeen();
  }

  private go(index: number): void {
    if (index < 0 || index >= this.steps.length) return;
    if (this.activeIndex >= 0 && this.activeIndex !== index) {
      this.steps[this.activeIndex]?.onLeave?.();
    }
    this.activeIndex = index;
    const step = this.steps[index];
    step.onEnter?.();

    this.stepLabel.textContent = "STEP " + (index + 1) + " OF " + this.steps.length;
    this.progressFill.style.width = (((index + 1) / this.steps.length) * 100).toFixed(1) + "%";
    this.heading.textContent = step.title;
    this.bodyEl.textContent = step.body;
    this.backBtn.disabled = index === 0;
    this.nextBtn.textContent = index === this.steps.length - 1 ? "Finish ✓" : "Next →";

    const target = this.opts.root.querySelector<HTMLElement>(step.selector);
    target?.scrollIntoView({ behavior: "smooth", block: "nearest" });

    // Wait a frame (or drawer transition) so bounding rect is exact
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => {
      this.positionSpotlight();
      if (step.selector === ".qv-drawer__panel") {
        setTimeout(() => this.positionSpotlight(), 240);
      }
    });
  }

  private positionSpotlight(): void {
    if (this.element.hidden || this.activeIndex < 0) return;
    const step = this.steps[this.activeIndex];
    const target = this.opts.root.querySelector<HTMLElement>(step.selector);
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const pad = 8;
    let rect: { left: number; top: number; width: number; height: number };
    if (target) {
      const r = target.getBoundingClientRect();
      rect = {
        left: Math.max(4, r.left - pad),
        top: Math.max(4, r.top - pad),
        width: Math.min(vw - 8, Math.max(48, r.width + pad * 2)),
        height: Math.min(vh - 8, Math.max(48, r.height + pad * 2)),
      };
    } else {
      rect = { left: vw * 0.25, top: vh * 0.25, width: vw * 0.5, height: vh * 0.4 };
    }

    this.spotlight.style.left = rect.left + "px";
    this.spotlight.style.top = rect.top + "px";
    this.spotlight.style.width = rect.width + "px";
    this.spotlight.style.height = rect.height + "px";

    // Smart placement for the Editorial Walkthrough Card
    const cardW = Math.min(340, vw - 24);
    const cardH = Math.max(190, this.card.offsetHeight || 220);
    const gap = 16;

    let cx: number;
    let cy: number;

    if (step.selector === ".qv-drawer__panel" && rect.left > cardW + gap + 12) {
      // Place to the left of the open drawer
      cx = rect.left - cardW - gap;
      cy = Math.max(24, Math.min(vh - cardH - 24, 92));
    } else if (rect.left + rect.width + gap + cardW < vw - 12) {
      // Place to the right of the dock card
      cx = rect.left + rect.width + gap;
      cy = Math.max(16, Math.min(vh - cardH - 16, rect.top));
    } else if (rect.left - gap - cardW > 12) {
      // Place to the left
      cx = rect.left - gap - cardW;
      cy = Math.max(16, Math.min(vh - cardH - 16, rect.top));
    } else if (rect.top + rect.height + gap + cardH < vh - 12) {
      // Place below
      cx = Math.max(12, Math.min(vw - cardW - 12, rect.left + (rect.width - cardW) / 2));
      cy = rect.top + rect.height + gap;
    } else if (rect.top - gap - cardH > 12) {
      // Place above
      cx = Math.max(12, Math.min(vw - cardW - 12, rect.left + (rect.width - cardW) / 2));
      cy = rect.top - gap - cardH;
    } else {
      // Fallback: bottom-right safe corner
      cx = Math.max(12, vw - cardW - 20);
      cy = Math.max(12, vh - cardH - 20);
    }

    this.card.style.left = Math.round(cx) + "px";
    this.card.style.top = Math.round(cy) + "px";
  }

  private readonly onViewportChange = (): void => {
    if (this.element.hidden) return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.positionSpotlight());
  };

  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.element.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      this.stop();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (this.activeIndex >= this.steps.length - 1) this.stop();
      else this.go(this.activeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (this.activeIndex > 0) this.go(this.activeIndex - 1);
    }
  };
}

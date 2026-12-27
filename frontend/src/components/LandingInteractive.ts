import { make } from "../dom";
import { registerSphereDemoHandler } from "./QuantumTerm";

export interface AccordionItem {
  readonly num: string;
  readonly tag: string;
  readonly title: string;
  readonly desc: string;
  readonly artSrc: string;
  readonly svg: string;
}

export interface CarouselSlide {
  readonly step: string;
  readonly badge: string;
  readonly title: string;
  readonly text: string;
  readonly svg: string;
}

export interface RevealPrinciple {
  readonly before: string;
  readonly em: string;
  readonly after: string;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Safely probes an optional custom artwork URL off-DOM so a missing PNG
 * never inserts a broken <img> element into the page.
 */
function probeImage(src: string, signal: AbortSignal, onReady: (src: string) => void): void {
  if (typeof Image === "undefined") return;
  const probe = new Image();
  probe.decoding = "async";
  probe.onload = () => {
    if (!signal.aborted) onReady(src);
  };
  signal.addEventListener("abort", () => {
    probe.onload = null;
    probe.onerror = null;
  });
  probe.src = src;
}

/**
 * Brand logo slot: renders crisp vector fallback immediately, and seamlessly
 * swaps in Mimi's custom PNG (e.g. /brand/logo.png) only if it exists.
 */
export function createBrandMark(
  src: string,
  alt: string,
  fallbackSvg: string,
  signal: AbortSignal,
): HTMLElement {
  const wrap = make("span", "qvl-brand__mark");
  const fallback = make("span", "qvl-brand__slot-fallback");
  fallback.setAttribute("aria-hidden", "true");
  fallback.innerHTML = fallbackSvg;
  wrap.append(fallback);

  probeImage(src, signal, (loadedSrc) => {
    const img = document.createElement("img");
    img.className = "qvl-brand__slot-img";
    img.src = loadedSrc;
    img.alt = alt;
    img.decoding = "async";
    wrap.replaceChildren(img);
  });

  return wrap;
}

/**
 * Domino Lettering: 3D-tilted character tiles that cascade cleanly on reveal
 * and ripple on hover or click with cubic-bezier(0.22, 1, 0.36, 1).
 */
export function createDominoHeading(text: string, signal: AbortSignal): HTMLHeadingElement {
  const heading = make("h1", "qvl-domino");
  heading.setAttribute("aria-label", text);

  const chars: HTMLSpanElement[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const span = make("span", ch === " " ? "qvl-domino__char is-space" : "qvl-domino__char");
    span.setAttribute("aria-hidden", "true");
    span.textContent = ch === " " ? "\u00A0" : ch;
    span.style.setProperty("--d", `${i * 38}ms`);
    heading.append(span);
    chars.push(span);
  }

  let revealFrame = 0;
  if (prefersReducedMotion()) {
    heading.classList.add("is-revealed");
  } else {
    revealFrame = requestAnimationFrame(() => {
      revealFrame = requestAnimationFrame(() => {
        heading.classList.add("is-revealed");
      });
    });
  }

  let rippleTimer: ReturnType<typeof setTimeout> | undefined;
  const triggerRipple = (): void => {
    if (prefersReducedMotion()) return;
    clearTimeout(rippleTimer);
    chars.forEach((span, idx) => {
      span.classList.remove("is-rippling");
      span.style.setProperty("--rd", `${idx * 24}ms`);
    });
    // Force reflow so rapid hover/click replays cleanly.
    void heading.offsetWidth;
    chars.forEach((span) => span.classList.add("is-rippling"));
    rippleTimer = setTimeout(
      () => {
        chars.forEach((span) => span.classList.remove("is-rippling"));
      },
      chars.length * 24 + 620,
    );
  };

  heading.addEventListener("mouseenter", triggerRipple, { signal });
  heading.addEventListener("click", triggerRipple, { signal });

  signal.addEventListener("abort", () => {
    cancelAnimationFrame(revealFrame);
    clearTimeout(rippleTimer);
  });

  return heading;
}

/**
 * Ink-on-paper micro-interactions (Day 2).
 * Flat drafting-ink motion only: no glows, blurs, or shadows. Every listener is
 * bound with the page AbortSignal, and timers / animation frames are cleared on abort.
 */

const SPARK_COUNT = 6;
const SPARK_DURATION_MS = 250;
const SPARK_REACH_PX = 18;

/**
 * Click Spark (Ink Flecks): six crisp 6px vector ink ticks (#7C63D8 / #181816)
 * radiate outward from the click point over 250ms ease-out, then remove themselves.
 * Keyboard activation (detail === 0) radiates from the centre of the control.
 */
export function attachInkSparks(target: HTMLElement, signal: AbortSignal): void {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const layers = new Set<HTMLElement>();

  target.addEventListener(
    "click",
    (event: MouseEvent) => {
      if (signal.aborted || prefersReducedMotion()) return;
      const rect = target.getBoundingClientRect();
      const fromKeyboard = event.detail === 0;
      const x = fromKeyboard ? rect.left + rect.width / 2 : event.clientX;
      const y = fromKeyboard ? rect.top + rect.height / 2 : event.clientY;

      const layer = make("span", "qvl-ink-spark");
      layer.setAttribute("aria-hidden", "true");
      layer.style.left = `${x.toFixed(1)}px`;
      layer.style.top = `${y.toFixed(1)}px`;

      for (let i = 0; i < SPARK_COUNT; i++) {
        const tick = make(
          "span",
          i % 2 === 0 ? "qvl-ink-spark__tick is-purple" : "qvl-ink-spark__tick is-ink",
        );
        const angle = (i / SPARK_COUNT) * Math.PI * 2 - Math.PI / 2;
        tick.style.setProperty("--tx", `${(Math.cos(angle) * SPARK_REACH_PX).toFixed(2)}px`);
        tick.style.setProperty("--ty", `${(Math.sin(angle) * SPARK_REACH_PX).toFixed(2)}px`);
        tick.style.setProperty("--rot", `${((angle * 180) / Math.PI).toFixed(1)}deg`);
        layer.append(tick);
      }

      // Fixed layer on <body>: never clipped by the sphere card's overflow: hidden.
      document.body.append(layer);
      layers.add(layer);
      const timer = setTimeout(() => {
        timers.delete(timer);
        layers.delete(layer);
        layer.remove();
      }, SPARK_DURATION_MS + 60);
      timers.add(timer);
    },
    { signal },
  );

  signal.addEventListener("abort", () => {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    layers.forEach((layer) => layer.remove());
    layers.clear();
  });
}

/**
 * Magnet: subtle pull toward the pointer (at most `maxOffset` px) on fine
 * pointers, with a smooth reset on pointerleave / blur. Skipped for reduced motion.
 */
export function attachMagnet(target: HTMLElement, signal: AbortSignal, maxOffset = 4): void {
  target.classList.add("qvl-magnet");

  const reset = (): void => {
    target.classList.remove("is-pulled");
    target.style.removeProperty("--mx");
    target.style.removeProperty("--my");
  };

  target.addEventListener(
    "pointermove",
    (event: PointerEvent) => {
      if (event.pointerType === "touch" || prefersReducedMotion()) return;
      const rect = target.getBoundingClientRect();
      // Undo the current pull so the centre is measured in the resting position.
      const shiftX = parseFloat(target.style.getPropertyValue("--mx")) || 0;
      const shiftY = parseFloat(target.style.getPropertyValue("--my")) || 0;
      const cx = rect.left + rect.width / 2 - shiftX;
      const cy = rect.top + rect.height / 2 - shiftY;
      const nx = Math.max(-1, Math.min(1, (event.clientX - cx) / (rect.width / 2 || 1)));
      const ny = Math.max(-1, Math.min(1, (event.clientY - cy) / (rect.height / 2 || 1)));
      target.style.setProperty("--mx", `${(nx * maxOffset).toFixed(2)}px`);
      target.style.setProperty("--my", `${(ny * maxOffset).toFixed(2)}px`);
      target.classList.add("is-pulled");
    },
    { signal },
  );
  target.addEventListener("pointerleave", reset, { signal });
  target.addEventListener("pointercancel", reset, { signal });
  target.addEventListener("blur", reset, { signal });
  signal.addEventListener("abort", reset);
}

/**
 * Drafting-Lamp Vellum Spotlight: a faint pale-purple or scientific-teal wash
 * follows the cursor across a flat paper panel, with a crisp ink border highlight.
 */
export function attachVellumSpotlight(
  target: HTMLElement,
  signal: AbortSignal,
  tone: "purple" | "teal" = "purple",
): void {
  target.classList.add("qvl-spot", tone === "teal" ? "qvl-spot--teal" : "qvl-spot--purple");

  const clear = (): void => {
    target.classList.remove("is-spotlit");
  };

  target.addEventListener(
    "pointermove",
    (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--spot-x", `${(event.clientX - rect.left).toFixed(1)}px`);
      target.style.setProperty("--spot-y", `${(event.clientY - rect.top).toFixed(1)}px`);
      target.classList.add("is-spotlit");
    },
    { signal },
  );
  target.addEventListener("pointerleave", clear, { signal });
  target.addEventListener("pointercancel", clear, { signal });
  signal.addEventListener("abort", clear);
}

/**
 * Interactive Hero Bloch Sphere:
 * - Drag anywhere on the sphere to steer theta & phi in real time.
 * - Click quantum gate buttons (|0>, H, X, Y, T) for exact Bloch rotations.
 * - Live tabular telemetry: theta, phi, P(|0>), P(|1>).
 * - Auto-probes /brand/hero.png off-DOM so Mimi can drop Clip Studio Paint
 *   artwork in and toggle between Artwork & Interactive modes with zero broken images.
 */
export function createHeroSphere(signal: AbortSignal): HTMLElement {
  const card = make("div", "qvl-sphere-card");

  const top = make("div", "qvl-sphere-card__top");
  top.append(
    make("span", "qvl-sphere-card__title", "Live Qubit Preview"),
    make("span", "qvl-sphere-card__fig", "FIG. 01 — BLOCH SPHERE"),
  );

  const modeSwitch = make("div", "qvl-sphere-card__mode");
  const interactiveBtn = make("button", "qvl-mode-btn is-active", "Live Sphere");
  interactiveBtn.type = "button";
  const artBtn = make("button", "qvl-mode-btn", "Artwork");
  artBtn.type = "button";
  modeSwitch.append(interactiveBtn, artBtn);
  top.append(modeSwitch);

  const stage = make("div", "qvl-sphere-stage");
  stage.setAttribute("role", "img");
  stage.setAttribute("aria-label", "3D Bloch sphere preview. Drag to steer the state.");

  const svgNS = "http://www.w3.org/2000/svg";
  const svgEl = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs: Record<string, string>,
  ): SVGElementTagNameMap[K] => {
    const node = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  const svg = svgEl("svg", {
    class: "qvl-sphere-stage__svg",
    viewBox: "0 0 360 330",
    "aria-hidden": "true",
    focusable: "false",
  });

  const cx = 180;
  const cy = 165;
  const radius = 114;

  // Editorial sphere wireframes: scientific teal & charcoal ink hairlines
  svg.append(
    svgEl("circle", {
      cx: String(cx),
      cy: String(cy),
      r: String(radius),
      fill: "rgba(58,130,125,0.04)",
      stroke: "#3A827D",
      "stroke-width": "1.35",
    }),
    svgEl("ellipse", {
      cx: String(cx),
      cy: String(cy),
      rx: String(radius),
      ry: String(Math.round(radius * 0.3)),
      fill: "rgba(58,130,125,0.07)",
      stroke: "rgba(58,130,125,0.6)",
      "stroke-width": "1.1",
    }),
    svgEl("ellipse", {
      cx: String(cx),
      cy: String(cy),
      rx: String(Math.round(radius * 0.38)),
      ry: String(radius),
      fill: "none",
      stroke: "rgba(58,130,125,0.32)",
      "stroke-width": "1",
      "stroke-dasharray": "3 4",
    }),
    svgEl("line", {
      x1: String(cx),
      y1: String(cy - radius - 16),
      x2: String(cx),
      y2: String(cy + radius + 16),
      stroke: "rgba(24,24,22,0.28)",
      "stroke-width": "1",
    }),
    svgEl("line", {
      x1: String(cx - radius - 12),
      y1: String(cy),
      x2: String(cx + radius + 12),
      y2: String(cy),
      stroke: "rgba(24,24,22,0.18)",
      "stroke-width": "1",
    }),
  );

  // Pole labels in Times New Roman
  const addLabel = (x: number, y: number, text: string, fill = "#57544D"): void => {
    const t = svgEl("text", {
      x: String(x),
      y: String(y),
      "text-anchor": "middle",
      "font-family": "Times New Roman, Times, serif",
      "font-size": "14",
      fill,
    });
    t.textContent = text;
    svg.append(t);
  };
  addLabel(cx, cy - radius - 22, "|0⟩", "#181816");
  addLabel(cx, cy + radius + 30, "|1⟩", "#181816");
  addLabel(cx + radius + 22, cy + 4, "+Y", "#3A827D");
  addLabel(cx - radius - 22, cy + 4, "−Y", "#3A827D");

  // Subtle harmonic contour ripple ring around the active sphere
  const contourRing = svgEl("circle", {
    cx: String(cx),
    cy: String(cy),
    r: String(radius + 10),
    fill: "none",
    stroke: "rgba(124,99,216,0.12)",
    "stroke-width": "1",
    "stroke-dasharray": "4 6",
    class: "qvl-sphere-contour",
  });

  // Ghost-trajectory gate preview primitives
  const ghostArc = svgEl("path", {
    fill: "none",
    stroke: "rgba(124,99,216,0.72)",
    "stroke-width": "1.65",
    "stroke-dasharray": "4 4",
    "stroke-linecap": "round",
    class: "qvl-ghost-arc",
    opacity: "0",
  });
  const ghostPulse = svgEl("circle", {
    r: "9",
    fill: "rgba(124,99,216,0.16)",
    opacity: "0",
  });
  const ghostLanding = svgEl("circle", {
    r: "4",
    fill: "rgba(124,99,216,0.75)",
    stroke: "#F7F4EC",
    "stroke-width": "1.2",
    opacity: "0",
  });

  // Dynamic state vector primitives in pale purple (#7C63D8)
  const dropLine = svgEl("line", {
    stroke: "rgba(124,99,216,0.5)",
    "stroke-width": "1.2",
    "stroke-dasharray": "3 3",
  });
  const eqShadow = svgEl("circle", {
    r: "3.2",
    fill: "rgba(124,99,216,0.65)",
  });
  const vecLine = svgEl("line", {
    x1: String(cx),
    y1: String(cy),
    stroke: "#7C63D8",
    "stroke-width": "3.2",
    "stroke-linecap": "round",
  });
  const vecTipHalo = svgEl("circle", {
    r: "10.5",
    fill: "rgba(124,99,216,0.18)",
    class: "qvl-tip-halo",
  });
  const vecTip = svgEl("circle", {
    r: "5.5",
    fill: "#7C63D8",
  });
  const originDot = svgEl("circle", {
    cx: String(cx),
    cy: String(cy),
    r: "3.2",
    fill: "#181816",
  });

  svg.append(
    contourRing,
    ghostArc,
    ghostPulse,
    ghostLanding,
    dropLine,
    eqShadow,
    vecLine,
    vecTipHalo,
    vecTip,
    originDot,
  );

  const hint = make("span", "qvl-sphere-stage__hint", "Drag sphere or apply a gate");
  stage.append(svg, hint);

  // Swappable Clip Studio Paint hero artwork slot (/brand/hero.png) — probed off-DOM
  probeImage("/brand/hero.png", signal, (loadedSrc) => {
    const heroArt = document.createElement("img");
    heroArt.className = "qvl-sphere-stage__art";
    heroArt.src = loadedSrc;
    heroArt.alt = "QuantVision custom hero illustration";
    heroArt.decoding = "async";
    stage.insertBefore(heroArt, hint);
    modeSwitch.classList.add("is-available");
  });

  interactiveBtn.addEventListener(
    "click",
    () => {
      stage.classList.remove("is-art-mode");
      interactiveBtn.classList.add("is-active");
      artBtn.classList.remove("is-active");
    },
    { signal },
  );
  artBtn.addEventListener(
    "click",
    () => {
      stage.classList.add("is-art-mode");
      artBtn.classList.add("is-active");
      interactiveBtn.classList.remove("is-active");
    },
    { signal },
  );

  // Live numeric telemetry with inline hairline micro spark-bars
  const readout = make("div", "qvl-sphere-readout");
  const makeCell = (
    label: string,
    tone: "purple" | "teal" = "purple",
  ): { el: HTMLElement; val: HTMLElement; fill: HTMLElement } => {
    const el = make("div", "qvl-readout-cell");
    const val = make("span", "qvl-readout-cell__val", "—");
    const bar = make("span", "qvl-readout-cell__bar");
    const fill = make("span", `qvl-readout-cell__fill qvl-readout-cell__fill--${tone}`);
    bar.append(fill);
    el.append(make("span", "qvl-readout-cell__label", label), val, bar);
    return { el, val, fill };
  };
  const thetaCell = makeCell("θ (polar)", "teal");
  const phiCell = makeCell("φ (phase)", "teal");
  const p0Cell = makeCell("P(|0⟩)", "purple");
  const p1Cell = makeCell("P(|1⟩)", "purple");
  readout.append(thetaCell.el, phiCell.el, p0Cell.el, p1Cell.el);

  // State angles & smooth interpolation
  let theta = 1.05;
  let phi = 0.65;
  let targetTheta = theta;
  let targetPhi = phi;
  let vectorScale = 1;
  let targetScale = 1;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let idleRaf = 0;
  let idleActive = false;
  let idleBaseTheta = theta;
  let idleBasePhi = phi;
  let idleStart = 0;

  const clampTheta = (v: number): number => Math.max(0.001, Math.min(Math.PI - 0.001, v));
  const wrapPhi = (v: number): number => {
    const twoPi = Math.PI * 2;
    return ((v % twoPi) + twoPi) % twoPi;
  };

  const projectBloch = (
    th: number,
    ph: number,
    scale = 1,
  ): { x: number; y: number; eqX: number; eqY: number } => {
    const bx = Math.sin(th) * Math.cos(ph) * scale;
    const by = Math.sin(th) * Math.sin(ph) * scale;
    const bz = Math.cos(th) * scale;
    return {
      x: cx + (by * 0.96 - bx * 0.28) * radius,
      y: cy - (bz * 0.98 - bx * 0.24) * radius,
      eqX: cx + (by * 0.96 - bx * 0.28) * radius,
      eqY: cy + bx * 0.28 * radius,
    };
  };

  const renderState = (): void => {
    const p = projectBloch(theta, phi, vectorScale);
    const px = p.x;
    const py = p.y;
    const eqX = p.eqX;
    const eqY = p.eqY;

    vecLine.setAttribute("x2", px.toFixed(1));
    vecLine.setAttribute("y2", py.toFixed(1));
    vecTip.setAttribute("cx", px.toFixed(1));
    vecTip.setAttribute("cy", py.toFixed(1));
    vecTipHalo.setAttribute("cx", px.toFixed(1));
    vecTipHalo.setAttribute("cy", py.toFixed(1));

    dropLine.setAttribute("x1", px.toFixed(1));
    dropLine.setAttribute("y1", py.toFixed(1));
    dropLine.setAttribute("x2", eqX.toFixed(1));
    dropLine.setAttribute("y2", eqY.toFixed(1));
    eqShadow.setAttribute("cx", eqX.toFixed(1));
    eqShadow.setAttribute("cy", eqY.toFixed(1));

    paintTelemetry();
  };

  // ---- Telemetry readouts: live values, plus gate-triggered scramble → count-up.
  interface TelemetryNums {
    theta: number;
    phi: number;
    p0: number;
    p1: number;
  }

  const SCRAMBLE_MS = 260;
  const COUNT_MS = 420;
  const CIPHER: readonly string[] = ["0", "1", "θ", "φ", "±"];
  const readoutVals = [thetaCell.val, phiCell.val, p0Cell.val, p1Cell.val];

  type TelemetryMode = "live" | "scramble" | "count";
  let telemetryMode: TelemetryMode = "live";
  let telemetryRaf = 0;
  let scrambleStart = 0;
  let countStart = 0;
  let countFrom: TelemetryNums = { theta: 0, phi: 0, p0: 0, p1: 0 };
  let shownNums: TelemetryNums = { theta: 0, phi: 0, p0: 0, p1: 0 };

  const liveNums = (): TelemetryNums => {
    const p0 = Math.cos(theta / 2) ** 2;
    return {
      theta: (theta * 180) / Math.PI,
      phi: (wrapPhi(phi) * 180) / Math.PI,
      p0: p0 * 100,
      p1: (1 - p0) * 100,
    };
  };

  const writeNums = (n: TelemetryNums): void => {
    thetaCell.val.textContent = `${n.theta.toFixed(0)}°`;
    phiCell.val.textContent = `${n.phi.toFixed(0)}°`;
    p0Cell.val.textContent = `${n.p0.toFixed(0)}%`;
    p1Cell.val.textContent = `${n.p1.toFixed(0)}%`;
    thetaCell.fill.style.width = `${Math.max(0, Math.min(100, (n.theta / 180) * 100)).toFixed(1)}%`;
    phiCell.fill.style.width = `${Math.max(0, Math.min(100, (n.phi / 360) * 100)).toFixed(1)}%`;
    p0Cell.fill.style.width = `${Math.max(0, Math.min(100, n.p0)).toFixed(1)}%`;
    p1Cell.fill.style.width = `${Math.max(0, Math.min(100, n.p1)).toFixed(1)}%`;
    shownNums = n;
  };

  const setScrambling = (on: boolean): void => {
    readoutVals.forEach((el) => el.classList.toggle("is-scrambling", on));
  };

  const stopTelemetryFx = (): void => {
    if (telemetryRaf) cancelAnimationFrame(telemetryRaf);
    telemetryRaf = 0;
    telemetryMode = "live";
    setScrambling(false);
  };

  // Mechanical cipher: characters cycle every ~45ms and lock left-to-right
  // onto the live digits during the second half of the 260ms window.
  const paintScramble = (elapsed: number): void => {
    const live = liveNums();
    const tick = Math.floor(elapsed / 45);
    const progress = elapsed / SCRAMBLE_MS;
    const cell = (value: number, suffix: string, salt: number): string => {
      const digits = Math.round(value).toFixed(0);
      let out = "";
      for (let i = 0; i < digits.length; i++) {
        const lockAt = 0.5 + ((i + 1) / (digits.length + 1)) * 0.45;
        out += progress >= lockAt ? digits[i] : CIPHER[(tick + salt + i * 2) % CIPHER.length];
      }
      return out + suffix;
    };
    thetaCell.val.textContent = cell(live.theta, "°", 0);
    phiCell.val.textContent = cell(live.phi, "°", 1);
    p0Cell.val.textContent = cell(live.p0, "%", 3);
    p1Cell.val.textContent = cell(live.p1, "%", 4);
  };

  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const lerpPhi = (a: number, b: number, t: number): number => {
    const d = ((b - a + 540) % 360) - 180;
    return (((a + d * t) % 360) + 360) % 360;
  };
  const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

  const telemetryLoop = (now: number): void => {
    telemetryRaf = 0;
    if (telemetryMode === "scramble") {
      const elapsed = now - scrambleStart;
      if (elapsed < SCRAMBLE_MS) {
        paintScramble(elapsed);
        telemetryRaf = requestAnimationFrame(telemetryLoop);
        return;
      }
      telemetryMode = "count";
      countStart = now;
      setScrambling(false);
    }
    if (telemetryMode === "count") {
      const t = Math.min(1, (now - countStart) / COUNT_MS);
      const e = easeOutCubic(t);
      const live = liveNums();
      writeNums({
        theta: lerp(countFrom.theta, live.theta, e),
        phi: lerpPhi(countFrom.phi, live.phi, e),
        p0: lerp(countFrom.p0, live.p0, e),
        p1: lerp(countFrom.p1, live.p1, e),
      });
      if (t < 1) {
        telemetryRaf = requestAnimationFrame(telemetryLoop);
        return;
      }
      telemetryMode = "live";
      writeNums(live);
    }
  };

  function paintTelemetry(): void {
    if (telemetryMode === "live") writeNums(liveNums());
  }

  /** Gate click: brief cipher scramble, then a smooth count into the live animated values. */
  const beginGateTelemetry = (): void => {
    if (prefersReducedMotion()) {
      stopTelemetryFx();
      writeNums(liveNums());
      return;
    }
    // Count from whatever is on screen (or the pre-gate value if re-clicked mid-scramble).
    if (telemetryMode !== "scramble") countFrom = { ...shownNums };
    if (telemetryRaf) cancelAnimationFrame(telemetryRaf);
    telemetryMode = "scramble";
    scrambleStart = performance.now();
    setScrambling(true);
    telemetryRaf = requestAnimationFrame(telemetryLoop);
  };

  const animate = (): void => {
    const dTheta = targetTheta - theta;
    let dPhi = ((targetPhi - phi + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(dPhi) < 0.0005) dPhi = 0;
    const dScale = targetScale - vectorScale;

    if (Math.abs(dTheta) > 0.001 || Math.abs(dPhi) > 0.001 || Math.abs(dScale) > 0.002) {
      theta += dTheta * 0.16;
      phi = wrapPhi(phi + dPhi * 0.16);
      vectorScale += dScale * 0.16;
      renderState();
      rafId = requestAnimationFrame(animate);
    } else {
      theta = targetTheta;
      phi = wrapPhi(targetPhi);
      vectorScale = targetScale;
      renderState();
      rafId = 0;
    }
  };

  const scheduleAnim = (): void => {
    if (prefersReducedMotion()) {
      theta = targetTheta;
      phi = wrapPhi(targetPhi);
      renderState();
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(animate);
  };

  type HeroGate = "|0⟩" | "H" | "X" | "Y" | "T";

  const computeGateTarget = (gate: HeroGate, curTh: number, curPh: number): [number, number] => {
    const x = Math.sin(curTh) * Math.cos(curPh);
    const y = Math.sin(curTh) * Math.sin(curPh);
    const z = Math.cos(curTh);
    const toAngles = (nx: number, ny: number, nz: number): [number, number] => {
      const n = Math.hypot(nx, ny, nz) || 1;
      return [
        clampTheta(Math.acos(Math.max(-1, Math.min(1, nz / n)))),
        wrapPhi(Math.atan2(ny, nx)),
      ];
    };
    if (gate === "|0⟩") return [0.001, 0];
    if (gate === "H") return toAngles(z, -y, x);
    if (gate === "X") return toAngles(x, -y, -z);
    if (gate === "Y") return toAngles(-x, y, -z);
    return [curTh, wrapPhi(curPh + Math.PI / 4)];
  };

  const clearGhostPreview = (): void => {
    ghostArc.setAttribute("opacity", "0");
    ghostLanding.setAttribute("opacity", "0");
    ghostPulse.setAttribute("opacity", "0");
  };

  const showGhostPreview = (gate: HeroGate): void => {
    const [tTh, tPh] = computeGateTarget(gate, targetTheta, targetPhi);
    const u0x = Math.sin(theta) * Math.cos(phi);
    const u0y = Math.sin(theta) * Math.sin(phi);
    const u0z = Math.cos(theta);
    const u1x = Math.sin(tTh) * Math.cos(tPh);
    const u1y = Math.sin(tTh) * Math.sin(tPh);
    const u1z = Math.cos(tTh);
    const dot = Math.max(-1, Math.min(1, u0x * u1x + u0y * u1y + u0z * u1z));

    const end = projectBloch(tTh, tPh, 1);
    ghostLanding.setAttribute("cx", end.x.toFixed(1));
    ghostLanding.setAttribute("cy", end.y.toFixed(1));
    ghostPulse.setAttribute("cx", end.x.toFixed(1));
    ghostPulse.setAttribute("cy", end.y.toFixed(1));
    ghostLanding.setAttribute("opacity", "1");
    ghostPulse.setAttribute("opacity", "1");

    if (dot > 0.999) {
      ghostArc.setAttribute("opacity", "0");
      return;
    }

    const steps = 20;
    const omega = Math.acos(dot);
    const parts: string[] = [];
    // Orthogonal great-circle vector if antipodal
    let ox = -u0y;
    let oy = u0x;
    let oz = 0;
    if (Math.hypot(ox, oy, oz) < 0.05) {
      ox = 1;
      oy = 0;
      oz = 0;
    }
    const on = Math.hypot(ox, oy, oz) || 1;
    ox /= on;
    oy /= on;
    oz /= on;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      let vx: number;
      let vy: number;
      let vz: number;
      if (dot < -0.998) {
        const a = t * Math.PI;
        vx = u0x * Math.cos(a) + ox * Math.sin(a);
        vy = u0y * Math.cos(a) + oy * Math.sin(a);
        vz = u0z * Math.cos(a) + oz * Math.sin(a);
      } else {
        const s = Math.sin(omega) || 1;
        const w0 = Math.sin((1 - t) * omega) / s;
        const w1 = Math.sin(t * omega) / s;
        vx = u0x * w0 + u1x * w1;
        vy = u0y * w0 + u1y * w1;
        vz = u0z * w0 + u1z * w1;
        const vn = Math.hypot(vx, vy, vz) || 1;
        vx /= vn;
        vy /= vn;
        vz /= vn;
      }
      const px = cx + (vy * 0.96 - vx * 0.28) * radius;
      const py = cy - (vz * 0.98 - vx * 0.24) * radius;
      parts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    ghostArc.setAttribute("d", parts.join(" "));
    ghostArc.setAttribute("opacity", "1");
  };

  // Idle breathing drift: activates after 3s untouched, stops immediately on interaction
  const stopIdleDrift = (): void => {
    clearTimeout(idleTimer);
    idleTimer = undefined;
    idleActive = false;
    if (idleRaf) cancelAnimationFrame(idleRaf);
    idleRaf = 0;
  };

  const idleLoop = (now: number): void => {
    if (!idleActive || signal.aborted) return;
    const t = (now - idleStart) / 1000;
    theta = clampTheta(idleBaseTheta + Math.sin(t * 0.75) * 0.085);
    phi = wrapPhi(idleBasePhi + Math.sin(t * 0.45) * 0.14);
    targetTheta = theta;
    targetPhi = phi;
    renderState();
    idleRaf = requestAnimationFrame(idleLoop);
  };

  const scheduleIdleDrift = (): void => {
    stopIdleDrift();
    if (prefersReducedMotion()) return;
    idleTimer = setTimeout(() => {
      if (signal.aborted || dragging) return;
      idleActive = true;
      idleBaseTheta = theta;
      idleBasePhi = phi;
      idleStart = performance.now();
      idleRaf = requestAnimationFrame(idleLoop);
    }, 3000);
  };

  card.addEventListener("pointerenter", stopIdleDrift, { signal });
  card.addEventListener("pointerleave", scheduleIdleDrift, { signal });

  // Exact single-qubit Bloch gate actions
  const applyGate = (gate: HeroGate): void => {
    stopIdleDrift();
    clearGhostPreview();
    targetScale = 1;
    const [nextTh, nextPh] = computeGateTarget(gate, targetTheta, targetPhi);
    targetTheta = nextTh;
    targetPhi = nextPh;
    scheduleAnim();
  };

  // Gate toolbar
  const controls = make("div", "qvl-sphere-controls");
  const gateGroup = make("div", "qvl-gate-group");
  const gates: readonly ("|0⟩" | "H" | "X" | "Y" | "T")[] = ["|0⟩", "H", "X", "Y", "T"];
  for (const g of gates) {
    const btn = make("button", "qvl-gate-btn", g);
    btn.type = "button";
    btn.setAttribute("aria-label", `Apply ${g} gate to preview qubit`);
    btn.addEventListener(
      "click",
      () => {
        beginGateTelemetry();
        applyGate(g);
      },
      { signal },
    );
    btn.addEventListener(
      "pointerenter",
      () => {
        stopIdleDrift();
        showGhostPreview(g);
      },
      { signal },
    );
    btn.addEventListener("pointerleave", clearGhostPreview, { signal });
    btn.addEventListener(
      "focus",
      () => {
        stopIdleDrift();
        showGhostPreview(g);
      },
      { signal },
    );
    btn.addEventListener("blur", clearGhostPreview, { signal });
    attachInkSparks(btn, signal);
    attachMagnet(btn, signal, 3);
    gateGroup.append(btn);
  }
  controls.append(gateGroup);

  // Pointer drag steering
  stage.addEventListener(
    "pointerdown",
    (e: PointerEvent) => {
      if (stage.classList.contains("is-art-mode")) return;
      stopIdleDrift();
      clearGhostPreview();
      targetScale = 1;
      vectorScale = 1;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.setPointerCapture(e.pointerId);
    },
    { signal },
  );

  stage.addEventListener(
    "pointermove",
    (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetPhi = wrapPhi(targetPhi + dx * 0.014);
      targetTheta = clampTheta(targetTheta + dy * 0.012);
      theta = targetTheta;
      phi = targetPhi;
      // Pointer-drag telemetry stays instant: no scramble or count-up lag.
      if (telemetryMode !== "live") stopTelemetryFx();
      renderState();
    },
    { signal },
  );

  const endDrag = (): void => {
    dragging = false;
  };
  stage.addEventListener("pointerup", endDrag, { signal });
  stage.addEventListener("pointercancel", endDrag, { signal });

  // Connect universal QuantumTerm "See it on the sphere →" action to this preview
  registerSphereDemoHandler((demo) => {
    stopIdleDrift();
    clearGhostPreview();
    stage.classList.remove("is-art-mode");
    interactiveBtn.classList.add("is-active");
    artBtn.classList.remove("is-active");
    targetTheta = clampTheta((demo.thetaDeg * Math.PI) / 180);
    targetPhi = wrapPhi((demo.phiDeg * Math.PI) / 180);
    targetScale = demo.tUs && demo.tUs > 0 ? Math.max(0.42, 1 - demo.tUs / 180) : 1;
    beginGateTelemetry();
    scheduleAnim();
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  signal.addEventListener("abort", () => {
    stopIdleDrift();
    registerSphereDemoHandler(null);
    cancelAnimationFrame(rafId);
    if (telemetryRaf) cancelAnimationFrame(telemetryRaf);
    telemetryRaf = 0;
  });

  renderState();
  scheduleIdleDrift();
  card.append(top, stage, controls, readout);
  return card;
}

/**
 * 3D Text Reveal: Scroll-driven kinetic typography band where stacked lines
 * rotate smoothly around a subtle 3D cylinder as you scroll through.
 */
export function createTextRevealBand(
  lines: readonly RevealPrinciple[],
  signal: AbortSignal,
): HTMLElement {
  const section = make("section", "qvl-reveal");
  section.setAttribute("aria-label", "QuantVision core principles");

  const container = make("div", "qvl-container");
  const header = make("div", "qvl-reveal__header");
  header.append(
    make("span", "qvl-section__kicker", "00 / CORE PRINCIPLES"),
    make("span", "qvl-reveal__scroll-note", "SCROLL TO INSPECT"),
  );

  const stage = make("div", "qvl-reveal__stage");
  const lineEls: HTMLElement[] = lines.map((line, idx) => {
    const row = make("div", "qvl-reveal__line");
    const textSpan = make("span", "qvl-reveal__text");
    textSpan.append(
      document.createTextNode(line.before),
      make("em", undefined, line.em),
      document.createTextNode(line.after),
    );
    row.append(make("span", "qvl-reveal__index", `0${idx + 1}`), textSpan);
    stage.append(row);
    return row;
  });

  container.append(header, stage);
  section.append(container);

  let rafId = 0;
  const update = (): void => {
    rafId = 0;
    const reduced = prefersReducedMotion();
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    // Normalized scroll progress: 0 as section enters bottom, 1 as it leaves top
    const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
    const focalIndex = progress * (lineEls.length - 1);

    let closestIdx = 0;
    let closestDist = Infinity;

    lineEls.forEach((el, idx) => {
      const dist = idx - focalIndex;
      const absDist = Math.abs(dist);
      if (absDist < closestDist) {
        closestDist = absDist;
        closestIdx = idx;
      }

      if (reduced) {
        el.style.transform = "none";
        el.style.opacity = "1";
      } else {
        const angle = Math.max(-42, Math.min(42, dist * 16));
        const depth = -absDist * 28;
        const opacity = Math.max(0.28, 1 - absDist * 0.26);
        el.style.transform = `translate3d(0, 0, ${depth.toFixed(1)}px) rotateX(${angle.toFixed(1)}deg)`;
        el.style.opacity = opacity.toFixed(2);
      }
    });

    lineEls.forEach((el, idx) => {
      el.classList.toggle("is-focal", idx === closestIdx);
    });
  };

  const onScroll = (): void => {
    if (!rafId) rafId = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", onScroll, { passive: true, signal });
  window.addEventListener("resize", onScroll, { passive: true, signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(rafId));

  // Initial layout pass
  rafId = requestAnimationFrame(update);

  return section;
}

/**
 * Accordion Gallery ("What is a Qubit?"):
 * 4 editorial expanding panels with crisp geometric SVG diagrams and optional
 * /brand/card-0X.png Clip Studio Paint artwork slots probed safely off-DOM.
 */
export function createAccordionGallery(
  items: readonly AccordionItem[],
  signal: AbortSignal,
): HTMLElement {
  const wrap = make("div", "qvl-accordion");
  wrap.setAttribute("role", "tablist");
  wrap.setAttribute("aria-label", "Qubit fundamentals");

  const panels: HTMLButtonElement[] = [];

  const setActive = (nextIndex: number): void => {
    panels.forEach((panel, idx) => {
      const active = idx === nextIndex;
      panel.classList.toggle("is-active", active);
      panel.setAttribute("aria-selected", String(active));
    });
  };

  items.forEach((item, idx) => {
    const panel = make("button", idx === 0 ? "qvl-acc-panel is-active" : "qvl-acc-panel");
    panel.type = "button";
    panel.setAttribute("role", "tab");
    panel.setAttribute("aria-selected", String(idx === 0));

    const top = make("div", "qvl-acc-panel__top");
    top.append(
      make("span", "qvl-acc-panel__num", item.num),
      make("span", "qvl-acc-panel__tag", item.tag),
    );

    const visual = make("div", "qvl-acc-panel__visual");
    const svgHost = document.createElement("div");
    svgHost.style.width = "100%";
    svgHost.style.height = "100%";
    svgHost.style.display = "grid";
    svgHost.style.placeItems = "center";
    svgHost.setAttribute("aria-hidden", "true");
    svgHost.innerHTML = item.svg;
    visual.append(svgHost);

    probeImage(item.artSrc, signal, (loadedSrc) => {
      const art = document.createElement("img");
      art.className = "qvl-acc-panel__art";
      art.src = loadedSrc;
      art.alt = `${item.title} illustration`;
      art.decoding = "async";
      visual.replaceChildren(art);
    });

    const body = make("div", "qvl-acc-panel__body");
    body.append(
      make("h3", "qvl-acc-panel__title", item.title),
      make("p", "qvl-acc-panel__desc", item.desc),
    );

    panel.append(top, visual, body);

    panel.addEventListener("click", () => setActive(idx), { signal });
    panel.addEventListener("mouseenter", () => setActive(idx), { signal });
    panel.addEventListener("focus", () => setActive(idx), { signal });
    panel.addEventListener(
      "keydown",
      (e: KeyboardEvent) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = (idx + 1) % panels.length;
          setActive(next);
          panels[next].focus();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          const prev = (idx - 1 + panels.length) % panels.length;
          setActive(prev);
          panels[prev].focus();
        }
      },
      { signal },
    );

    attachVellumSpotlight(panel, signal, "purple");

    panels.push(panel);
    wrap.append(panel);
  });

  return wrap;
}

/**
 * Depth Carousel ("How It Works"):
 * Interactive 3D depth-rail card stack with pointer swipe/drag, prev/next
 * buttons, dot indicators, and keyboard ArrowLeft/ArrowRight support.
 */
export function createDepthCarousel(
  slides: readonly CarouselSlide[],
  signal: AbortSignal,
): HTMLElement {
  const root = make("div", "qvl-carousel");

  const viewport = make("div", "qvl-carousel__viewport");
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-roledescription", "carousel");
  viewport.setAttribute("aria-label", "How QuantVision works");

  let activeIndex = 0;
  const slideEls: HTMLElement[] = [];
  const dotEls: HTMLButtonElement[] = [];

  const render = (): void => {
    const count = slides.length;
    slideEls.forEach((el, idx) => {
      let offset = idx - activeIndex;
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;

      const abs = Math.abs(offset);
      const tx = offset * 56;
      const tz = -abs * 120;
      const ry = -offset * 14;
      const scale = Math.max(0.76, 1 - abs * 0.11);
      const opacity = abs > 1 ? 0.3 : abs === 1 ? 0.68 : 1;

      el.classList.toggle("is-active", idx === activeIndex);
      el.style.zIndex = String(10 - abs);
      el.style.opacity = opacity.toFixed(2);
      el.style.transform = `translate(-50%, -50%) translate3d(${tx}%, 0, ${tz}px) rotateY(${ry}deg) scale(${scale.toFixed(2)})`;
      el.setAttribute("aria-hidden", String(idx !== activeIndex));
    });

    dotEls.forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === activeIndex);
      dot.setAttribute("aria-current", idx === activeIndex ? "true" : "false");
    });
  };

  const go = (next: number): void => {
    activeIndex = ((next % slides.length) + slides.length) % slides.length;
    render();
  };

  slides.forEach((slide, idx) => {
    const card = make("article", "qvl-carousel__slide");
    const head = make("div", "qvl-carousel__slide-head");
    head.append(
      make("span", "qvl-carousel__step", slide.step),
      make("span", "qvl-carousel__badge", slide.badge),
    );

    const icon = make("div", "qvl-carousel__icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = slide.svg;

    card.append(
      head,
      icon,
      make("h3", "qvl-carousel__title", slide.title),
      make("p", "qvl-carousel__text", slide.text),
    );

    card.addEventListener(
      "click",
      () => {
        if (idx !== activeIndex) go(idx);
      },
      { signal },
    );

    slideEls.push(card);
    viewport.append(card);
  });

  // Pointer drag / swipe support
  let dragStartX: number | null = null;
  viewport.addEventListener(
    "pointerdown",
    (e: PointerEvent) => {
      dragStartX = e.clientX;
    },
    { signal },
  );
  viewport.addEventListener(
    "pointerup",
    (e: PointerEvent) => {
      if (dragStartX === null) return;
      const dx = e.clientX - dragStartX;
      dragStartX = null;
      if (dx < -40) go(activeIndex + 1);
      else if (dx > 40) go(activeIndex - 1);
    },
    { signal },
  );
  viewport.addEventListener(
    "pointercancel",
    () => {
      dragStartX = null;
    },
    { signal },
  );

  // Keyboard support
  viewport.addEventListener(
    "keydown",
    (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(activeIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(activeIndex - 1);
      }
    },
    { signal },
  );

  // Controls row
  const controls = make("div", "qvl-carousel__controls");
  const dots = make("div", "qvl-carousel__dots");
  slides.forEach((slide, idx) => {
    const dot = make("button", "qvl-carousel__dot");
    dot.type = "button";
    dot.setAttribute("aria-label", `Go to step ${idx + 1}: ${slide.title}`);
    dot.addEventListener("click", () => go(idx), { signal });
    dotEls.push(dot);
    dots.append(dot);
  });

  const arrows = make("div", "qvl-carousel__arrows");
  const prevBtn = make("button", "qvl-btn qvl-btn--sm", "← Prev");
  prevBtn.type = "button";
  prevBtn.addEventListener("click", () => go(activeIndex - 1), { signal });

  const nextBtn = make("button", "qvl-btn qvl-btn--sm", "Next →");
  nextBtn.type = "button";
  nextBtn.addEventListener("click", () => go(activeIndex + 1), { signal });

  arrows.append(prevBtn, nextBtn);
  controls.append(dots, arrows);

  const note = make(
    "p",
    "qvl-carousel__note",
    "Hand tracking runs locally in your browser via MediaPipe. Video never leaves your computer.",
  );

  root.append(viewport, controls, note);
  render();
  return root;
}

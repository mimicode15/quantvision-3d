import {
  GLOSSARY_PATTERNS,
  QUANTUM_GLOSSARY,
  type QuantumTermEntry,
  type QuantumTermId,
  type SphereDemo,
} from "../content/glossary";
import { make } from "../dom";

type DemoHandler = (demo: SphereDemo) => void;

let activeDemoHandler: DemoHandler | null = null;
let popoverEl: HTMLElement | null = null;
let activeTrigger: HTMLElement | null = null;
let activeTermId: QuantumTermId | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let globalsBound = false;

const HIDE_GRACE_MS = 170;

/** Register the live Bloch sphere handler for the currently mounted route (#/ or #/play). */
export function registerSphereDemoHandler(handler: DemoHandler | null): void {
  activeDemoHandler = handler;
}

function clearHideTimer(): void {
  if (hideTimer !== undefined) {
    clearTimeout(hideTimer);
    hideTimer = undefined;
  }
}

export function closeQuantumPopover(): void {
  clearHideTimer();
  if (popoverEl) {
    popoverEl.classList.remove("is-open");
    popoverEl.hidden = true;
  }
  if (activeTrigger) {
    activeTrigger.setAttribute("aria-expanded", "false");
    activeTrigger = null;
  }
  activeTermId = null;
}

function scheduleClose(): void {
  clearHideTimer();
  hideTimer = setTimeout(() => {
    closeQuantumPopover();
  }, HIDE_GRACE_MS);
}

function ensurePopover(): HTMLElement {
  if (popoverEl && document.body.contains(popoverEl)) return popoverEl;

  const card = make("div", "qvt-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Quantum term definition");
  card.hidden = true;

  card.addEventListener("pointerenter", () => clearHideTimer());
  card.addEventListener("pointerleave", (e: PointerEvent) => {
    if (e.pointerType !== "touch") scheduleClose();
  });

  document.body.append(card);
  popoverEl = card;

  if (!globalsBound && typeof window !== "undefined") {
    globalsBound = true;
    window.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Escape" && popoverEl && !popoverEl.hidden) {
        const trigger = activeTrigger;
        closeQuantumPopover();
        trigger?.focus();
      }
    });
    window.addEventListener(
      "pointerdown",
      (e: PointerEvent) => {
        if (!popoverEl || popoverEl.hidden) return;
        const target = e.target as Node | null;
        if (target && (popoverEl.contains(target) || activeTrigger?.contains(target))) return;
        closeQuantumPopover();
      },
      { capture: true },
    );
    window.addEventListener("hashchange", () => closeQuantumPopover());
    window.addEventListener(
      "scroll",
      () => {
        if (activeTrigger && popoverEl && !popoverEl.hidden) {
          positionPopover(activeTrigger, popoverEl);
        }
      },
      { passive: true },
    );
  }

  return card;
}

function positionPopover(trigger: HTMLElement, card: HTMLElement): void {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 12;

  card.style.left = "0px";
  card.style.top = "0px";
  const cRect = card.getBoundingClientRect();
  const cw = cRect.width || 312;
  const ch = cRect.height || 150;

  let left = rect.left + rect.width / 2 - cw / 2;
  left = Math.max(pad, Math.min(vw - cw - pad, left));

  let top = rect.bottom + 10;
  let placedAbove = false;
  if (top + ch > vh - pad && rect.top - ch - 10 >= pad) {
    top = rect.top - ch - 10;
    placedAbove = true;
  } else {
    top = Math.max(pad, Math.min(vh - ch - pad, top));
  }

  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(top)}px`;
  card.dataset.placement = placedAbove ? "top" : "bottom";
}

function runDemo(entry: QuantumTermEntry): void {
  const demo = entry.demo;
  if (!demo) return;
  closeQuantumPopover();
  if (activeDemoHandler) {
    activeDemoHandler(demo);
    return;
  }
  const params = new URLSearchParams();
  params.set("theta", String(demo.thetaDeg));
  params.set("phi", String(demo.phiDeg));
  if (demo.tUs && demo.tUs > 0) params.set("t", String(demo.tUs));
  window.location.hash = `#/play?${params.toString()}`;
}

function openPopover(trigger: HTMLElement, id: QuantumTermId): void {
  clearHideTimer();
  const entry = QUANTUM_GLOSSARY[id];
  if (!entry) return;

  const card = ensurePopover();
  if (activeTrigger && activeTrigger !== trigger) {
    activeTrigger.setAttribute("aria-expanded", "false");
  }
  activeTrigger = trigger;
  activeTermId = id;
  trigger.setAttribute("aria-expanded", "true");

  card.replaceChildren();

  const layout = make("div", "qvt-card__layout");
  const visual = make("div", "qvt-card__visual");
  visual.innerHTML = entry.svg;

  const copy = make("div", "qvt-card__copy");
  const head = make("div", "qvt-card__head");
  head.append(make("span", "qvt-card__title", entry.term));
  if (entry.symbol) {
    head.append(make("span", "qvt-card__sym", entry.symbol));
  }
  const desc = make("p", "qvt-card__desc", entry.intuition);
  copy.append(head, desc);

  if (entry.demo) {
    const demoBtn = make("button", "qvt-card__demo", "See it on the sphere →");
    demoBtn.type = "button";
    demoBtn.addEventListener("click", () => runDemo(entry));
    copy.append(demoBtn);
  }

  layout.append(visual, copy);
  card.append(layout);

  card.hidden = false;
  positionPopover(trigger, card);
  requestAnimationFrame(() => {
    card.classList.add("is-open");
  });
}

/** Creates an accessible inline dotted-underline term trigger. */
export function quantumTerm(id: QuantumTermId, displayText?: string): HTMLButtonElement {
  const entry = QUANTUM_GLOSSARY[id];
  const btn = make("button", "qv-term", displayText ?? entry.term);
  btn.type = "button";
  btn.dataset.term = id;
  btn.setAttribute("aria-haspopup", "dialog");
  btn.setAttribute("aria-expanded", "false");

  btn.addEventListener("pointerenter", (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    openPopover(btn, id);
  });
  btn.addEventListener("pointerleave", (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    scheduleClose();
  });
  btn.addEventListener("focus", () => openPopover(btn, id));
  btn.addEventListener("blur", () => scheduleClose());
  btn.addEventListener("click", (e: MouseEvent) => {
    e.stopPropagation();
    if (activeTrigger === btn && activeTermId === id && popoverEl && !popoverEl.hidden) {
      closeQuantumPopover();
    } else {
      openPopover(btn, id);
    }
  });

  return btn;
}

const SKIP_TAGS = new Set([
  "A",
  "BUTTON",
  "CODE",
  "PRE",
  "SCRIPT",
  "STYLE",
  "SVG",
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "H1",
]);

/**
 * Walks text nodes inside `container` and wraps matching quantum terms with `quantumTerm()`.
 * By default wraps each term at most once per container so prose stays calm and editorial.
 */
export function enrichWithQuantumTerms(
  container: HTMLElement,
  options: { maxPerTerm?: number; excludeIds?: readonly QuantumTermId[] } = {},
): void {
  const maxPerTerm = options.maxPerTerm ?? 1;
  const excluded = new Set(options.excludeIds ?? []);
  const counts = new Map<QuantumTermId, number>();

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    const parent = current.parentElement;
    if (
      parent &&
      !SKIP_TAGS.has(parent.tagName) &&
      !parent.closest("a, button, .qv-term, .katex, svg, .qvt-card") &&
      (current.textContent ?? "").trim().length > 0
    ) {
      textNodes.push(current as Text);
    }
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    const text = node.textContent ?? "";
    let bestMatch: { index: number; length: number; id: QuantumTermId; text: string } | null = null;
    for (const pat of GLOSSARY_PATTERNS) {
      if (excluded.has(pat.id)) continue;
      if ((counts.get(pat.id) ?? 0) >= maxPerTerm) continue;
      const m = pat.regex.exec(text);
      if (!m || m.index === undefined) continue;
      if (
        !bestMatch ||
        m.index < bestMatch.index ||
        (m.index === bestMatch.index && m[0].length > bestMatch.length)
      ) {
        bestMatch = { index: m.index, length: m[0].length, id: pat.id, text: m[0] };
      }
    }
    if (!bestMatch) continue;

    const frag = document.createDocumentFragment();
    const before = text.slice(0, bestMatch.index);
    const after = text.slice(bestMatch.index + bestMatch.length);
    if (before) frag.append(document.createTextNode(before));
    frag.append(quantumTerm(bestMatch.id, bestMatch.text));
    if (after) frag.append(document.createTextNode(after));

    counts.set(bestMatch.id, (counts.get(bestMatch.id) ?? 0) + 1);
    node.replaceWith(frag);
  }
}

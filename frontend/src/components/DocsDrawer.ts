import {
  DEEP_DIVE_TABS,
  DOC_SECTIONS,
  EQUATION_SYMBOLS,
  GLOSSARY_TERMS,
  type Block,
} from "../content/docs";
import { make } from "../dom";
import { enrichWithQuantumTerms } from "./QuantumTerm";
import type { KatexLike } from "./MathHUD";

const loadKatex = async (): Promise<KatexLike> => {
  const { render } = await import("katex");
  return { render };
};

const FOCUSABLE = 'button, a[href], input, [tabindex]:not([tabindex="-1"])';
const DEG = Math.PI / 180;

export interface DocsDrawerOptions {
  loader?: () => Promise<KatexLike>;
  onLoadState?: (thetaDeg: number, phiDeg: number, tUs?: number, note?: string) => void;
}

/** An interactive slide-in learning companion: search, tabs, equation explorer, mini Bloch sandbox, and glossary. */
export class DocsDrawer {
  readonly element: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly searchInput: HTMLInputElement;
  private readonly body: HTMLElement;
  private readonly loader: () => Promise<KatexLike>;
  private readonly onLoadState?: (
    thetaDeg: number,
    phiDeg: number,
    tUs?: number,
    note?: string,
  ) => void;
  private opener: HTMLElement | null = null;
  private rendered = false;
  private navButtons: HTMLButtonElement[] = [];
  private navIndicator: HTMLElement | null = null;

  constructor(optionsOrLoader?: DocsDrawerOptions | (() => Promise<KatexLike>)) {
    if (typeof optionsOrLoader === "function") {
      this.loader = optionsOrLoader;
    } else {
      this.loader = optionsOrLoader?.loader ?? loadKatex;
      this.onLoadState = optionsOrLoader?.onLoadState;
    }

    this.element = make("div", "qv-drawer");
    this.element.hidden = true;

    const backdrop = make("div", "qv-drawer__backdrop");
    backdrop.addEventListener("click", () => this.close());

    this.panel = make("aside", "qv-drawer__panel");
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.setAttribute("aria-labelledby", "qv-docs-title");

    const head = make("div", "qv-drawer__head");
    const title = make("h2", undefined, "Field Guide");
    title.id = "qv-docs-title";
    this.closeButton = make("button", "qv-btn qv-drawer__close", "Close");
    this.closeButton.type = "button";
    this.closeButton.addEventListener("click", () => this.close());
    head.append(title, this.closeButton);

    // Search bar with Cmd/Ctrl+K support
    const searchWrap = make("div", "qv-drawer__search");
    this.searchInput = make("input", "qv-drawer__input");
    this.searchInput.type = "search";
    this.searchInput.placeholder = "Search concepts, gates, or glossary terms… (⌘K)";
    this.searchInput.setAttribute("aria-label", "Filter documentation and glossary");
    this.searchInput.addEventListener("input", () => this.applyFilter());
    this.searchInput.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        const firstVisible = this.body.querySelector<HTMLElement>(".qv-doc:not([hidden])");
        firstVisible?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    searchWrap.append(this.searchInput);

    // Sliding active-pill nav tabs
    const nav = make("nav", "qv-drawer__nav qv-pillbar");
    nav.setAttribute("aria-label", "Docs sections");
    this.navIndicator = make("span", "qv-pillbar__indicator");
    this.navIndicator.setAttribute("aria-hidden", "true");
    nav.append(this.navIndicator);

    const tabs = [
      ...DOC_SECTIONS.map((s) => ({ id: s.id, title: s.title })),
      { id: "glossary", title: "Glossary" },
    ];

    tabs.forEach((tab, idx) => {
      const link = make("button", "qv-pillbar__btn qv-drawer__link", tab.title);
      link.type = "button";
      link.classList.toggle("is-active", idx === 0);
      link.addEventListener("click", () => {
        this.setActiveNav(link);
        const target = this.body.querySelector(`#qv-doc-${tab.id}`);
        if (target instanceof HTMLElement) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          target.focus({ preventScroll: true });
        }
      });
      this.navButtons.push(link);
      nav.append(link);
    });

    this.body = make("div", "qv-drawer__body");
    this.panel.append(head, searchWrap, nav, this.body);
    this.element.append(backdrop, this.panel);
    this.element.addEventListener("keydown", (event) => this.onKey(event));
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(opener?: HTMLElement): void {
    if (this.isOpen) return;
    this.opener = opener ?? (document.activeElement as HTMLElement | null);
    if (!this.rendered) this.render();
    this.element.hidden = false;
    requestAnimationFrame(() => {
      this.element.classList.add("qv-drawer--open");
      if (this.navButtons[0]) this.setActiveNav(this.navButtons[0]);
    });
    this.closeButton.focus();
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.classList.remove("qv-drawer--open");
    this.element.hidden = true;
    this.opener?.focus();
    this.opener = null;
  }

  private setActiveNav(target: HTMLButtonElement): void {
    for (const btn of this.navButtons) btn.classList.toggle("is-active", btn === target);
    if (this.navIndicator) {
      this.navIndicator.style.width = `${target.offsetWidth}px`;
      this.navIndicator.style.transform = `translateX(${target.offsetLeft}px)`;
    }
  }

  private applyFilter(): void {
    const q = this.searchInput.value.trim().toLowerCase();
    const sections = this.body.querySelectorAll<HTMLElement>(".qv-doc");
    for (const sec of sections) {
      if (sec.id === "qv-doc-glossary") {
        let visibleTerms = 0;
        const cards = sec.querySelectorAll<HTMLElement>(".qv-gloss__item");
        for (const card of cards) {
          const match = !q || (card.dataset.search ?? "").includes(q);
          card.hidden = !match;
          if (match) visibleTerms++;
        }
        sec.hidden = q.length > 0 && visibleTerms === 0;
      } else {
        const text = (sec.textContent ?? "").toLowerCase();
        sec.hidden = q.length > 0 && !text.includes(q);
      }
    }
  }

  private onKey(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.searchInput.focus();
      this.searchInput.select();
      return;
    }
    if (event.key === "Escape") {
      event.stopPropagation();
      this.close();
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...this.panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => !el.hidden && el.offsetParent !== null,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private render(): void {
    this.rendered = true;
    const mathNodes: { el: HTMLElement; tex: string }[] = [];

    for (const section of DOC_SECTIONS) {
      const wrap = make("section", "qv-doc");
      wrap.id = `qv-doc-${section.id}`;
      wrap.tabIndex = -1;
      wrap.append(make("h3", undefined, section.title));
      for (const block of section.blocks) {
        wrap.append(this.buildBlock(block, mathNodes));
      }

      const tryChips = this.buildTryChips(section.id);
      if (tryChips) wrap.append(tryChips);
      if (section.id === "sphere") {
        wrap.append(this.buildMiniSandbox());
      }
      if (section.id === "math") {
        wrap.append(this.buildEquationExplorer(), this.buildDeepDiveTabs());
      }
      enrichWithQuantumTerms(wrap, { maxPerTerm: 1 });

      this.body.append(wrap);
    }

    this.body.append(this.buildGlossary());

    void this.loader()
      .then((katex) => {
        for (const { el, tex } of mathNodes) {
          try {
            katex.render(tex, el, { throwOnError: false, displayMode: true });
          } catch {
            el.textContent = tex;
          }
        }
      })
      .catch(() => {
        // leave the plain TeX text in place if KaTeX failed to load
      });
  }

  private buildTryChips(sectionId: string): HTMLElement | null {
    const presets: Record<
      string,
      readonly { label: string; theta: number; phi: number; t: number }[]
    > = {
      sphere: [
        { label: "|+⟩ on the equator", theta: 90, phi: 0, t: 0 },
        { label: "|−i⟩ phase state", theta: 90, phi: 270, t: 0 },
        { label: "|1⟩ south pole", theta: 180, phi: 0, t: 0 },
      ],
      math: [
        { label: "T-gate (+45° phase)", theta: 90, phi: 45, t: 0 },
        { label: "Balanced 75/25 tilt", theta: 60, phi: 30, t: 0 },
      ],
      noise: [
        { label: "T1/T2 decay (70 µs)", theta: 90, phi: 0, t: 70 },
        { label: "Heavy mixed state (140 µs)", theta: 110, phi: 45, t: 140 },
      ],
    };
    const list = presets[sectionId];
    if (!list) return null;
    const row = make("div", "qv-try-chips");
    row.append(make("span", "qv-try-chips__label", "Try this state:"));
    for (const item of list) {
      const btn = make("button", "qv-try-chip", item.label);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (this.onLoadState) {
          this.onLoadState(item.theta, item.phi, item.t, `Field Guide: ${item.label}`);
        } else {
          const p = new URLSearchParams({ theta: String(item.theta), phi: String(item.phi) });
          if (item.t > 0) p.set("t", String(item.t));
          window.location.hash = `#/play?${p.toString()}`;
        }
      });
      row.append(btn);
    }
    return row;
  }

  private buildMiniSandbox(): HTMLElement {
    const box = make("div", "qv-mini");
    box.append(make("h4", "qv-mini__title", "Mini Bloch sandbox"));

    let thetaDeg = 60;
    let phiDeg = 45;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "-110 -110 220 220");
    svg.setAttribute("class", "qv-mini__svg");
    svg.setAttribute("aria-label", "Live 2D Bloch projection");
    svg.innerHTML = `
      <circle cx="0" cy="0" r="84" fill="#faf8f3" stroke="#181816" stroke-width="1.2" stroke-opacity="0.35"/>
      <ellipse cx="0" cy="0" rx="84" ry="26" fill="#3a827d" fill-opacity="0.10" stroke="#3a827d" stroke-width="1" stroke-dasharray="3 3"/>
      <line x1="0" y1="-94" x2="0" y2="94" stroke="#93918c" stroke-width="1"/>
      <line x1="-94" y1="0" x2="94" y2="0" stroke="#93918c" stroke-width="1"/>
      <text x="0" y="-98" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" fill="#181816">|0⟩</text>
      <text x="0" y="108" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" fill="#181816">|1⟩</text>
      <text x="98" y="4" text-anchor="start" font-family="Times New Roman, serif" font-size="11" fill="#181816">|+⟩</text>
      <line class="qv-mini__drop" x1="0" y1="0" x2="0" y2="0" stroke="#3a827d" stroke-width="1" stroke-dasharray="3 2"/>
      <line class="qv-mini__vec" x1="0" y1="0" x2="0" y2="-84" stroke="#7c63d8" stroke-width="2.5" stroke-linecap="round"/>
      <circle class="qv-mini__tip" cx="0" cy="-84" r="4.5" fill="#7c63d8"/>
    `;

    const vecLine = svg.querySelector<SVGLineElement>(".qv-mini__vec")!;
    const dropLine = svg.querySelector<SVGLineElement>(".qv-mini__drop")!;
    const tipDot = svg.querySelector<SVGCircleElement>(".qv-mini__tip")!;

    const controls = make("div", "qv-mini__controls");
    const makeSlider = (label: string, min: number, max: number, initial: number) => {
      const row = make("label", "qv-mini__row");
      const name = make("span", undefined, label);
      const input = make("input", "qv-range");
      input.type = "range";
      input.min = String(min);
      input.max = String(max);
      input.value = String(initial);
      const out = make("output", "qv-mini__val", `${initial}°`);
      row.append(name, input, out);
      return { row, input, out };
    };

    const thetaS = makeSlider("θ", 0, 180, thetaDeg);
    const phiS = makeSlider("φ", 0, 360, phiDeg);

    const bars = make("div", "qv-mini__bars");
    const p0Text = make("span", "qv-mini__prob");
    const p1Text = make("span", "qv-mini__prob");
    const p0Track = make("div", "qv-mini__track");
    const p0Fill = make("div", "qv-mini__fill qv-mini__fill--purple");
    p0Track.append(p0Fill);
    bars.append(p0Text, p0Track, p1Text);

    const loadBtn = make("button", "qv-btn qv-btn--sm qv-btn--primary", "Load in 3D Simulator →");
    loadBtn.type = "button";
    loadBtn.addEventListener("click", () => {
      if (this.onLoadState) {
        this.onLoadState(
          thetaDeg,
          phiDeg,
          0,
          `Loaded from Field Guide (θ=${thetaDeg}°, φ=${phiDeg}°)`,
        );
        this.close();
      } else {
        window.location.hash = `#/play?theta=${thetaDeg}&phi=${phiDeg}`;
        this.close();
      }
    });

    const update = (): void => {
      thetaDeg = thetaS.input.valueAsNumber;
      phiDeg = phiS.input.valueAsNumber;
      thetaS.out.textContent = `${thetaDeg}°`;
      phiS.out.textContent = `${phiDeg}°`;

      const th = thetaDeg * DEG;
      const ph = phiDeg * DEG;
      const x = Math.sin(th) * Math.cos(ph);
      const y = Math.sin(th) * Math.sin(ph);
      const z = Math.cos(th);

      // Isometric-like 2D projection onto the SVG circle
      const px = (x * 0.92 + y * 0.36) * 84;
      const py = (-z + y * 0.28) * 84;
      const eqY = y * 0.28 * 84;

      vecLine.setAttribute("x2", px.toFixed(1));
      vecLine.setAttribute("y2", py.toFixed(1));
      tipDot.setAttribute("cx", px.toFixed(1));
      tipDot.setAttribute("cy", py.toFixed(1));
      dropLine.setAttribute("x1", px.toFixed(1));
      dropLine.setAttribute("y1", py.toFixed(1));
      dropLine.setAttribute("x2", px.toFixed(1));
      dropLine.setAttribute("y2", eqY.toFixed(1));

      const p0 = Math.cos(th / 2) ** 2;
      const p1 = 1 - p0;
      p0Text.textContent = `P(|0⟩) = ${(p0 * 100).toFixed(1)}%`;
      p1Text.textContent = `P(|1⟩) = ${(p1 * 100).toFixed(1)}%`;
      p0Fill.style.width = `${(p0 * 100).toFixed(1)}%`;
    };

    thetaS.input.addEventListener("input", update);
    phiS.input.addEventListener("input", update);
    update();

    controls.append(thetaS.row, phiS.row, bars, loadBtn);
    const grid = make("div", "qv-mini__grid");
    grid.append(svg, controls);
    box.append(grid);
    return box;
  }

  private buildEquationExplorer(): HTMLElement {
    const box = make("div", "qv-eqexp");
    box.append(make("h4", "qv-mini__title", "Symbol explorer (click any symbol)"));

    const chips = make("div", "qv-eqexp__chips");
    const card = make("div", "qv-eqexp__card");
    const buttons: HTMLButtonElement[] = [];

    const select = (idx: number): void => {
      const item = EQUATION_SYMBOLS[idx];
      buttons.forEach((b, i) => {
        const active = i === idx;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      card.innerHTML =
        `<div class="qv-eqexp__name"><strong>${item.symbol}</strong> — ${item.name}</div>` +
        `<p class="qv-eqexp__plain">${item.plainEnglish}</p>` +
        `<p class="qv-eqexp__math">${item.mathDetail}</p>`;
    };

    EQUATION_SYMBOLS.forEach((item, idx) => {
      const btn = make("button", "qv-eqexp__chip", item.symbol);
      btn.type = "button";
      btn.addEventListener("click", () => select(idx));
      buttons.push(btn);
      chips.append(btn);
    });

    select(0);
    box.append(chips, card);
    return box;
  }

  private buildDeepDiveTabs(): HTMLElement {
    const box = make("div", "qv-tabs");
    const head = make("div", "qv-tabs__head");
    const tabButtons: HTMLButtonElement[] = [];
    const copyBtn = make("button", "qv-btn qv-btn--sm", "Copy summary");
    copyBtn.type = "button";
    const body = make("p", "qv-tabs__body");

    let activeIdx = 0;
    const renderTab = (idx: number): void => {
      activeIdx = idx;
      tabButtons.forEach((b, i) => {
        b.classList.toggle("is-active", i === idx);
        b.setAttribute("aria-selected", String(i === idx));
      });
      body.textContent = DEEP_DIVE_TABS[idx].body;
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
    const wrap = make("section", "qv-doc");
    wrap.id = "qv-doc-glossary";
    wrap.tabIndex = -1;
    wrap.append(make("h3", undefined, "Beginner glossary (16 core terms)"));

    const list = make("div", "qv-gloss");
    for (const entry of GLOSSARY_TERMS) {
      const details = make("details", "qv-gloss__item");
      details.dataset.search =
        `${entry.term} ${entry.symbol ?? ""} ${entry.category} ${entry.definition}`.toLowerCase();

      const summary = make("summary", "qv-gloss__summary");
      const termSpan = make("span", "qv-gloss__term", entry.term);
      const meta = make("span", "qv-gloss__meta", entry.symbol ?? entry.category);
      summary.append(termSpan, meta);

      const def = make("p", "qv-gloss__def", entry.definition);
      details.append(summary, def);
      list.append(details);
    }

    wrap.append(list);
    return wrap;
  }

  private buildBlock(block: Block, mathNodes: { el: HTMLElement; tex: string }[]): HTMLElement {
    if (block.kind === "p") return make("p", undefined, block.text);
    if (block.kind === "list") {
      const ul = make("ul");
      for (const item of block.items) ul.append(make("li", undefined, item));
      return ul;
    }
    const figure = make("figure", "qv-doc__math");
    const formula = make("div", undefined, block.tex);
    mathNodes.push({ el: formula, tex: block.tex });
    figure.append(formula);
    if (block.caption) figure.append(make("figcaption", undefined, block.caption));
    return figure;
  }
}

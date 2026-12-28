import { DOC_SECTIONS, GLOSSARY_TERMS } from "../../content/docs";
import { make } from "../../dom";
import type { DocsActions } from "./StateChip";

export interface CommandItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly keywords: string;
  readonly tabId: string;
  readonly runLabel?: string;
  readonly onRun?: (actions: DocsActions) => void;
}

const COMMAND_CATALOG: readonly CommandItem[] = [
  {
    id: "gate-h",
    title: "Hadamard Gate (H)",
    subtitle: "Superposition · 180° about (X+Z)/√2",
    keywords: "hadamard h gate superposition equator",
    tabId: "math",
    runLabel: "Run H",
    onRun: (a) => {
      a.applyGate("H");
      a.pulseControl("H");
    },
  },
  {
    id: "gate-x",
    title: "Pauli-X Gate (Bit Flip)",
    subtitle: "180° rotation about X axis",
    keywords: "pauli x bit flip not gate",
    tabId: "math",
    runLabel: "Run X",
    onRun: (a) => {
      a.applyGate("X");
      a.pulseControl("X");
    },
  },
  {
    id: "gate-y",
    title: "Pauli-Y Gate",
    subtitle: "180° rotation about Y axis",
    keywords: "pauli y gate bit phase flip",
    tabId: "math",
    runLabel: "Run Y",
    onRun: (a) => {
      a.applyGate("Y");
      a.pulseControl("Y");
    },
  },
  {
    id: "gate-z",
    title: "Pauli-Z Gate (Phase Flip)",
    subtitle: "180° rotation about Z axis",
    keywords: "pauli z phase flip gate",
    tabId: "math",
    runLabel: "Run Z",
    onRun: (a) => {
      a.applyGate("Z");
      a.pulseControl("Z");
    },
  },
  {
    id: "gate-s",
    title: "Phase S Gate (+90°)",
    subtitle: "Quarter turn around the equator",
    keywords: "phase s gate quarter turn 90",
    tabId: "math",
    runLabel: "Run S",
    onRun: (a) => {
      a.applyGate("S");
      a.pulseControl("S");
    },
  },
  {
    id: "gate-t",
    title: "Phase T Gate (+45°)",
    subtitle: "Eighth turn around the equator",
    keywords: "phase t gate eighth turn 45 pi/8",
    tabId: "math",
    runLabel: "Run T",
    onRun: (a) => {
      a.applyGate("T");
      a.pulseControl("T");
    },
  },
  {
    id: "state-plus",
    title: "Superposition |+⟩",
    subtitle: "Equator state (θ=90°, φ=0°) · 50/50 odds",
    keywords: "plus superposition equator |+> 50 50",
    tabId: "sphere",
    runLabel: "Load |+⟩",
    onRun: (a) => {
      a.loadState(90, 0, 0, "Command: |+⟩");
      a.pulseControl("theta");
    },
  },
  {
    id: "state-zero",
    title: "Ground State |0⟩",
    subtitle: "North Pole (θ=0°) · 100% chance of 0",
    keywords: "zero ground north pole |0> reset",
    tabId: "sphere",
    runLabel: "Load |0⟩",
    onRun: (a) => {
      a.loadState(0, 0, 0, "Command: |0⟩");
      a.pulseControl("theta");
    },
  },
  {
    id: "state-one",
    title: "Excited State |1⟩",
    subtitle: "South Pole (θ=180°) · 100% chance of 1",
    keywords: "one excited south pole |1>",
    tabId: "sphere",
    runLabel: "Load |1⟩",
    onRun: (a) => {
      a.loadState(180, 0, 0, "Command: |1⟩");
      a.pulseControl("theta");
    },
  },
  {
    id: "demo-decoherence",
    title: "T1 / T2 Hardware Decoherence",
    subtitle: "Shrinks vector inside sphere (Tr ρ² < 1)",
    keywords: "t1 t2 decoherence noise relaxation dephasing mixed purity",
    tabId: "noise",
    runLabel: "Demo 70µs",
    onRun: (a) => {
      a.loadState(90, 0, 70, "Command: 70 µs decoherence");
      a.pulseControl("noise");
    },
  },
  {
    id: "action-measure",
    title: "Measure in Z Basis",
    subtitle: "Probabilistic collapse to |0⟩ or |1⟩",
    keywords: "measure collapse born rule palm projection",
    tabId: "sphere",
    runLabel: "Measure",
    onRun: (a) => {
      a.measureNow("command palette");
      a.pulseControl("measure");
    },
  },
  ...DOC_SECTIONS.map((s) => ({
    id: "sec-" + s.id,
    title: s.title,
    subtitle: "Field Guide section",
    keywords: (s.id + " " + s.title).toLowerCase(),
    tabId: s.id,
  })),
  ...GLOSSARY_TERMS.map((g, idx) => ({
    id: "gloss-" + idx,
    title: g.symbol ? g.term + " (" + g.symbol + ")" : g.term,
    subtitle: "Glossary · " + g.category,
    keywords: (
      g.term +
      " " +
      (g.symbol ?? "") +
      " " +
      g.category +
      " " +
      g.definition
    ).toLowerCase(),
    tabId: "glossary",
  })),
];

function fuzzyScore(query: string, item: CommandItem): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const title = item.title.toLowerCase();
  const hay = title + " " + item.subtitle.toLowerCase() + " " + item.keywords;
  if (title.startsWith(q)) return 100;
  if (title.includes(q)) return 80;
  if (hay.includes(q)) return 55;
  let qi = 0;
  for (let i = 0; i < title.length && qi < q.length; i++) {
    if (title[i] === q[qi]) qi++;
  }
  return qi === q.length ? 30 : 0;
}

function highlightMatch(text: string, query: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const q = query.trim();
  if (!q) {
    frag.append(document.createTextNode(text));
    return frag;
  }
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) {
    frag.append(document.createTextNode(text));
    return frag;
  }
  if (idx > 0) frag.append(document.createTextNode(text.slice(0, idx)));
  frag.append(make("mark", "qv-cmd__mark", text.slice(idx, idx + q.length)));
  if (idx + q.length < text.length) {
    frag.append(document.createTextNode(text.slice(idx + q.length)));
  }
  return frag;
}

export interface CommandSearchOptions {
  input: HTMLInputElement;
  actions: DocsActions;
  onJumpToTab: (tabId: string, queryText?: string) => void;
}

/** Floating ⌘K Command Palette with fuzzy filtering, ↑/↓/Enter navigation, and Jump + Run actions. */
export class DocsCommandSearch {
  readonly dropdown: HTMLElement;
  private items: CommandItem[] = [];
  private activeIdx = 0;
  private open = false;

  constructor(private readonly opts: CommandSearchOptions) {
    this.dropdown = make("div", "qv-cmd");
    this.dropdown.setAttribute("role", "listbox");
    this.dropdown.setAttribute("aria-label", "Field Guide commands");
    this.dropdown.hidden = true;

    opts.input.addEventListener("input", () => this.refresh());
    opts.input.addEventListener("focus", () => {
      if (opts.input.value.trim().length > 0) this.refresh();
    });
    opts.input.addEventListener("keydown", (e: KeyboardEvent) => this.onKey(e));

    document.addEventListener("pointerdown", (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (this.open && target && !this.dropdown.contains(target) && target !== opts.input) {
        this.close();
      }
    });
  }

  close(): void {
    this.open = false;
    this.dropdown.hidden = true;
  }

  private refresh(): void {
    const q = this.opts.input.value.trim();
    if (!q) {
      this.close();
      return;
    }
    const scored = COMMAND_CATALOG.map((item) => ({ item, score: fuzzyScore(q, item) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 7);

    this.items = scored.map((x) => x.item);
    this.activeIdx = 0;
    this.render(q);
    this.open = true;
    this.dropdown.hidden = false;
  }

  private render(query: string): void {
    this.dropdown.replaceChildren();
    if (this.items.length === 0) {
      this.dropdown.append(make("p", "qv-cmd__empty", 'No matches for "' + query + '"'));
      return;
    }

    this.items.forEach((item, idx) => {
      const row = make("div", "qv-cmd__row");
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(idx === this.activeIdx));
      row.classList.toggle("is-active", idx === this.activeIdx);

      const info = make("div", "qv-cmd__info");
      const title = make("div", "qv-cmd__title");
      title.append(highlightMatch(item.title, query));
      const sub = make("div", "qv-cmd__sub", item.subtitle);
      info.append(title, sub);

      const btns = make("div", "qv-cmd__actions");
      const jumpBtn = make("button", "qv-cmd__btn", "Jump to Guide");
      jumpBtn.type = "button";
      jumpBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.opts.onJumpToTab(item.tabId, item.title);
        this.close();
      });
      btns.append(jumpBtn);

      if (item.onRun && item.runLabel) {
        const runBtn = make("button", "qv-cmd__btn qv-cmd__btn--run", item.runLabel);
        runBtn.type = "button";
        runBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          item.onRun?.(this.opts.actions);
          this.close();
        });
        btns.append(runBtn);
      }

      row.addEventListener("pointerenter", () => {
        this.activeIdx = idx;
        this.syncSelection();
      });
      row.addEventListener("click", () => {
        this.opts.onJumpToTab(item.tabId, item.title);
        this.close();
      });

      row.append(info, btns);
      this.dropdown.append(row);
    });
  }

  private syncSelection(): void {
    const rows = this.dropdown.querySelectorAll<HTMLElement>(".qv-cmd__row");
    rows.forEach((r, i) => {
      const on = i === this.activeIdx;
      r.classList.toggle("is-active", on);
      r.setAttribute("aria-selected", String(on));
    });
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.open || this.items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.activeIdx = (this.activeIdx + 1) % this.items.length;
      this.syncSelection();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.activeIdx = (this.activeIdx - 1 + this.items.length) % this.items.length;
      this.syncSelection();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = this.items[this.activeIdx];
      if (!item) return;
      if (e.shiftKey && item.onRun) {
        item.onRun(this.opts.actions);
      } else {
        this.opts.onJumpToTab(item.tabId, item.title);
      }
      this.close();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    }
  }
}

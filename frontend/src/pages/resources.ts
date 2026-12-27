import "../styles/resources.css";
import { attachMagnet, createBrandMark } from "../components/LandingInteractive";
import { enrichWithQuantumTerms } from "../components/QuantumTerm";
import { GITHUB_URL } from "../content/links";
import {
  QUANTUM_RESOURCES,
  RESOURCE_CATEGORIES,
  type QuantumResource,
  type ResourceCategory,
} from "../content/resources";
import { make } from "../dom";
import type { Mount } from "../router";

const BRAND_MARK_SVG = `
<svg viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1" y="1" width="24" height="24" rx="3" fill="#F7F4EC" stroke="#181816" stroke-width="1.2"/>
  <circle cx="13" cy="13" r="8" stroke="#3A827D" stroke-width="1.15"/>
  <ellipse cx="13" cy="13" rx="8" ry="2.7" stroke="rgba(58,130,125,0.55)" stroke-width="0.95"/>
  <line x1="13" y1="13" x2="18.2" y2="7.8" stroke="#7C63D8" stroke-width="2" stroke-linecap="round"/>
  <circle cx="13" cy="13" r="1.4" fill="#181816"/>
</svg>`;

const CATEGORY_BADGES: Record<ResourceCategory, string> = {
  "Hands-On Labs": `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="7" stroke="#3A827D" stroke-width="1.2"/>
    <ellipse cx="10" cy="10" rx="7" ry="2.4" stroke="#3A827D" stroke-opacity="0.55" stroke-width="0.95"/>
    <line x1="10" y1="10" x2="14.5" y2="5.5" stroke="#7C63D8" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="10" cy="10" r="1.2" fill="#181816"/>
  </svg>`,
  "Textbooks & Courses": `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <path d="M3 4.5H9.2C10 4.5 10 5.5 10 5.5V15.5C10 15.5 9.8 14.7 9 14.7H3V4.5Z" stroke="#181816" stroke-width="1.15"/>
    <path d="M17 4.5H10.8C10 4.5 10 5.5 10 5.5V15.5C10 15.5 10.2 14.7 11 14.7H17V4.5Z" stroke="#3A827D" stroke-width="1.15"/>
    <line x1="12.2" y1="8" x2="15" y2="8" stroke="#7C63D8" stroke-width="1.2"/>
    <line x1="12.2" y1="11" x2="14.6" y2="11" stroke="#7C63D8" stroke-width="1.2"/>
  </svg>`,
  "Open-Source SDKs": `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <rect x="3" y="4" width="14" height="12" rx="1.8" stroke="#181816" stroke-width="1.15"/>
    <path d="M7 8.5L5.2 10L7 11.5" stroke="#3A827D" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M13 8.5L14.8 10L13 11.5" stroke="#3A827D" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="10.8" y1="7.5" x2="9.2" y2="12.5" stroke="#7C63D8" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`,
  "Quantum Economics": `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <line x1="3" y1="15.5" x2="17" y2="15.5" stroke="#181816" stroke-width="1.15"/>
    <line x1="3" y1="4" x2="3" y2="15.5" stroke="#181816" stroke-width="1.15"/>
    <path d="M5 13L8.5 9.8L11.5 11.2L16 5.5" stroke="#7C63D8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="16" cy="5.5" r="1.5" fill="#3A827D"/>
  </svg>`,
};

function makeCategoryTag(category: ResourceCategory): HTMLElement {
  const tag = make("span", "qvr-tag");
  const icon = make("span", "qvr-tag__icon");
  icon.innerHTML = CATEGORY_BADGES[category];
  tag.append(icon, document.createTextNode(category));
  return tag;
}

export const mountResources: Mount = (root) => {
  const controller = new AbortController();
  const { signal } = controller;

  const shell = make("div", "qvr-shell");

  // Sticky editorial navbar matching #/ cleanly
  const header = make("header", "qvr-header");
  const headerInner = make("div", "qvr-header__inner");

  const brand = make("a", "qvr-brand");
  brand.href = "#/";
  brand.append(
    createBrandMark("/brand/logo.png", "QuantVision logo", BRAND_MARK_SVG, signal),
    make("span", undefined, "QuantVision"),
  );

  const navLinks = make("nav", "qvr-nav__links");
  navLinks.setAttribute("aria-label", "Primary");
  const homeLink = make("a", "qvr-nav__link", "Home");
  homeLink.href = "#/";
  const resLink = make("a", "qvr-nav__link is-current", "Resources");
  resLink.href = "#/resources";
  resLink.setAttribute("aria-current", "page");
  const ghLink = make("a", "qvr-nav__link", "GitHub");
  ghLink.href = GITHUB_URL;
  ghLink.target = "_blank";
  ghLink.rel = "noopener noreferrer";
  navLinks.append(homeLink, resLink, ghLink);

  const navActions = make("div", "qvr-nav__actions");
  const playCta = make("a", "qv-btn qv-btn--sm qv-btn--primary qvr-nav__cta", "Launch playground");
  playCta.href = "#/play";
  attachMagnet(playCta, signal, 3);
  navActions.append(playCta);

  headerInner.append(brand, navLinks, navActions);
  header.append(headerInner);

  const page = make("main", "qvr");

  // Hero header
  const hero = make("section", "qvr-hero");
  hero.append(
    make("p", "qvr-eyebrow", "VERIFIED READING & LAB DIRECTORY"),
    make("h1", "qvr-title", "Dive Deeper Into Quantum Computing"),
    make(
      "p",
      "qvr-lead",
      "Curated quantum labs, open-source SDKs, university courses, and frontier-tech economics—every link live-verified and paired with hands-on Bloch sphere experiments.",
    ),
  );
  enrichWithQuantumTerms(hero, { maxPerTerm: 1 });

  // Curated Archive 3D Carousel
  const gallerySection = make("section", "qvr-gallery-sec");
  gallerySection.setAttribute("aria-label", "Curated Archive featured quantum resources");

  const galleryHead = make("div", "qvr-gallery__head");
  galleryHead.append(
    make("h2", "qvr-sec-title", "Curated Archive"),
    make("p", "qvr-sec-sub", "Drag, click a side card, or use ← / → to orbit featured picks."),
  );

  const stage = make("div", "qvr-wheel");
  stage.tabIndex = 0;
  stage.setAttribute("role", "region");
  stage.setAttribute("aria-label", "Curated Archive gallery");

  const featured = QUANTUM_RESOURCES.slice(0, 7);
  let activeIndex = 0;
  const wheelCards: HTMLElement[] = [];

  const renderWheel = (): void => {
    const count = featured.length;
    wheelCards.forEach((card, idx) => {
      let offset = idx - activeIndex;
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;
      const abs = Math.abs(offset);
      const tx = offset * 58;
      const ty = abs * abs * 10;
      const tz = -abs * 135;
      const ry = -offset * 17;
      const rz = offset * 2.1;
      const scale = Math.max(0.74, 1 - abs * 0.11);
      const opacity = abs > 2 ? 0 : abs === 2 ? 0.34 : abs === 1 ? 0.72 : 1;

      card.classList.toggle("is-active", idx === activeIndex);
      card.style.zIndex = String(20 - abs);
      card.style.opacity = opacity.toFixed(2);
      card.style.pointerEvents = abs > 2 ? "none" : "auto";
      card.dataset.baseTransform = `translate(-50%, -50%) translate3d(${tx}%, ${ty}px, ${tz}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale.toFixed(2)})`;
      card.style.transform = card.dataset.baseTransform;
      card.setAttribute("aria-hidden", String(idx !== activeIndex));
    });
  };

  const stepWheel = (next: number): void => {
    activeIndex = ((next % featured.length) + featured.length) % featured.length;
    renderWheel();
  };

  featured.forEach((item, idx) => {
    const card = make("article", "qvr-wheel__card");
    const top = make("div", "qvr-card__meta");
    top.append(makeCategoryTag(item.category), make("span", "qvr-level", item.level));

    const title = make("h3", "qvr-wheel__title", item.title);
    const org = make("p", "qvr-wheel__org", item.org);
    const desc = make("p", "qvr-wheel__desc", item.summary);
    enrichWithQuantumTerms(desc, { maxPerTerm: 1 });

    const actions = make("div", "qvr-card__actions");
    const visit = make("a", "qv-btn qv-btn--sm qv-btn--primary", "Visit resource ↗");
    visit.href = item.url;
    visit.target = "_blank";
    visit.rel = "noopener noreferrer";
    actions.append(visit);
    if (item.simulatorLink) {
      const sim = make("a", "qv-btn qv-btn--sm", item.simulatorLink.label);
      sim.href = item.simulatorLink.hash;
      actions.append(sim);
    }

    card.append(top, title, org, desc, actions);
    card.addEventListener(
      "click",
      (e: MouseEvent) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        if (idx !== activeIndex) stepWheel(idx);
      },
      { signal },
    );

    // Subtle tactile hover tilt on the active center card
    card.addEventListener(
      "pointermove",
      (e: PointerEvent) => {
        if (e.pointerType === "touch" || idx !== activeIndex) return;
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        const tiltY = (nx * 5).toFixed(2);
        const tiltX = (-ny * 4).toFixed(2);
        card.style.transform = `${card.dataset.baseTransform ?? ""} rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
      },
      { signal },
    );
    card.addEventListener(
      "pointerleave",
      () => {
        if (card.dataset.baseTransform) card.style.transform = card.dataset.baseTransform;
      },
      { signal },
    );

    wheelCards.push(card);
    stage.append(card);
  });

  // Momentum-aware pointer drag / swipe
  let dragStartX: number | null = null;
  let dragStartTime = 0;
  stage.addEventListener(
    "pointerdown",
    (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button")) return;
      dragStartX = e.clientX;
      dragStartTime = performance.now();
    },
    { signal },
  );
  stage.addEventListener(
    "pointerup",
    (e: PointerEvent) => {
      if (dragStartX === null) return;
      const dx = e.clientX - dragStartX;
      const dt = Math.max(16, performance.now() - dragStartTime);
      const velocity = Math.abs(dx) / dt;
      dragStartX = null;
      const step = velocity > 0.75 && Math.abs(dx) > 120 ? 2 : 1;
      if (dx < -38) stepWheel(activeIndex + step);
      else if (dx > 38) stepWheel(activeIndex - step);
    },
    { signal },
  );
  stage.addEventListener(
    "pointercancel",
    () => {
      dragStartX = null;
    },
    { signal },
  );
  stage.addEventListener(
    "keydown",
    (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepWheel(activeIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepWheel(activeIndex - 1);
      }
    },
    { signal },
  );

  const wheelControls = make("div", "qvr-wheel__controls");
  const prev = make("button", "qv-btn qv-btn--sm", "← Prev");
  prev.type = "button";
  prev.addEventListener("click", () => stepWheel(activeIndex - 1), { signal });
  const next = make("button", "qv-btn qv-btn--sm", "Next →");
  next.type = "button";
  next.addEventListener("click", () => stepWheel(activeIndex + 1), { signal });
  attachMagnet(prev, signal, 2.5);
  attachMagnet(next, signal, 2.5);
  wheelControls.append(prev, next);

  gallerySection.append(galleryHead, stage, wheelControls);
  renderWheel();

  // Filterable Full Resource Directory
  const dirSection = make("section", "qvr-dir");
  const dirHead = make("div", "qvr-dir__head");
  dirHead.append(make("h2", "qvr-sec-title", "Complete Verified Directory"));

  const filterBar = make("div", "qv-pillbar qvr-filterbar");
  filterBar.setAttribute("role", "group");
  filterBar.setAttribute("aria-label", "Filter resources by category");
  const indicator = make("span", "qv-pillbar__indicator");
  indicator.setAttribute("aria-hidden", "true");
  filterBar.append(indicator);

  const grid = make("div", "qvr-grid");
  const filterButtons: HTMLButtonElement[] = [];

  const moveIndicator = (target: HTMLButtonElement): void => {
    indicator.style.width = `${target.offsetWidth}px`;
    indicator.style.transform = `translateX(${target.offsetLeft}px)`;
  };

  const renderCard = (item: QuantumResource): HTMLElement => {
    const card = make("article", "qvr-card");
    const meta = make("div", "qvr-card__meta");
    meta.append(makeCategoryTag(item.category), make("span", "qvr-level", item.level));
    const title = make("h3", "qvr-card__title", item.title);
    const org = make("p", "qvr-card__org", item.org);
    const summary = make("p", "qvr-card__summary", item.summary);
    const why = make("p", "qvr-card__why", `Why it matters: ${item.whyItMatters}`);
    enrichWithQuantumTerms(summary, { maxPerTerm: 1 });
    enrichWithQuantumTerms(why, { maxPerTerm: 1 });

    const actions = make("div", "qvr-card__actions");
    const visit = make("a", "qv-btn qv-btn--sm qv-btn--primary", "Open ↗");
    visit.href = item.url;
    visit.target = "_blank";
    visit.rel = "noopener noreferrer";
    actions.append(visit);
    if (item.simulatorLink) {
      const sim = make("a", "qv-btn qv-btn--sm", item.simulatorLink.label);
      sim.href = item.simulatorLink.hash;
      actions.append(sim);
    }

    card.append(meta, title, org, summary, why, actions);
    return card;
  };

  const renderGrid = (cat: "All" | ResourceCategory): void => {
    const list =
      cat === "All" ? QUANTUM_RESOURCES : QUANTUM_RESOURCES.filter((r) => r.category === cat);
    grid.replaceChildren(...list.map(renderCard));
  };

  RESOURCE_CATEGORIES.forEach((cat, idx) => {
    const btn = make("button", "qv-pillbar__btn", cat);
    btn.type = "button";
    btn.classList.toggle("is-active", idx === 0);
    btn.setAttribute("aria-pressed", String(idx === 0));
    btn.addEventListener(
      "click",
      () => {
        for (const b of filterButtons) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        }
        moveIndicator(btn);
        renderGrid(cat);
      },
      { signal },
    );
    filterButtons.push(btn);
    filterBar.append(btn);
  });

  renderGrid("All");
  dirHead.append(filterBar);
  dirSection.append(dirHead, grid);

  page.append(hero, gallerySection, dirSection);
  shell.append(header, page);
  root.append(shell);

  requestAnimationFrame(() => {
    if (filterButtons[0]) moveIndicator(filterButtons[0]);
  });

  return () => {
    controller.abort();
  };
};

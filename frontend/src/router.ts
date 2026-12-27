export type Route = "home" | "play" | "resources";

/** "#/play" -> "play", "#/resources" -> "resources". Anything unknown falls back to home. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, "").split(/[?#]/)[0];
  if (path === "play") return "play";
  if (path === "resources") return "resources";
  return "home";
}

export interface PlayParams {
  theta?: number;
  phi?: number;
  t?: number;
}

/** Parse optional query parameters on #/play, e.g. #/play?theta=90&phi=45&t=60. */
export function parsePlayParams(hash: string): PlayParams | null {
  const queryIndex = hash.indexOf("?");
  if (queryIndex === -1) return null;
  const search = new URLSearchParams(hash.slice(queryIndex + 1));
  const out: PlayParams = {};
  const parseNum = (key: string): number | undefined => {
    const raw = search.get(key);
    if (raw === null || raw.trim() === "") return undefined;
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
  };
  const theta = parseNum("theta");
  const phi = parseNum("phi");
  const t = parseNum("t");
  if (theta !== undefined) out.theta = Math.max(0, Math.min(180, theta));
  if (phi !== undefined) out.phi = ((phi % 360) + 360) % 360;
  if (t !== undefined) out.t = Math.max(0, Math.min(300, t));
  return Object.keys(out).length > 0 ? out : null;
}

/** A page mounts itself into `root` and returns a function that cleans it up. */
export type Mount = (root: HTMLElement) => () => void;

const PAGE_TITLES: Record<Route, string> = {
  home: "QuantVision — See the Invisible",
  play: "Simulation · QuantVision",
  resources: "Resources · QuantVision",
};

export function startRouter(root: HTMLElement, pages: Record<Route, Mount>): void {
  let cleanup: (() => void) | null = null;

  const show = (): void => {
    cleanup?.();
    root.replaceChildren();
    const route = parseRoute(window.location.hash);
    document.body.dataset.page = route;
    document.title = PAGE_TITLES[route];
    window.scrollTo(0, 0);
    cleanup = pages[route](root);
    const first = root.firstElementChild;
    if (first instanceof HTMLElement) {
      first.classList.add("qv-route-enter");
    }
  };

  window.addEventListener("hashchange", show);
  show();
}

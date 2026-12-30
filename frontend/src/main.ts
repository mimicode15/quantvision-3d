import { inject } from "@vercel/analytics";
import "katex/dist/katex.min.css";
import "./index.css";
import { createLayout, startApp, type AppHandle, type SceneLike } from "./app";
import { DocsDrawer } from "./components/DocsDrawer";
import { SimulatorWalkthrough } from "./components/SimulatorWalkthrough";
import { installErrorBoundary } from "./errors/boundary";
import { mountLanding } from "./pages/landing";
import { mountResources } from "./pages/resources";
import { perfRequested, setMarks } from "./perf/marks";
import { PerfOverlay } from "./perf/PerfOverlay";
import { parsePlayParams, startRouter, type Mount } from "./router";
import { BlochScene } from "./scene/BlochScene";
import { attachGestures } from "./vision/attachGestures";
import { wakeServer } from "./api/wakeServer";
import { startVision, type VisionHandle } from "./vision/startVision";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("#app is missing from index.html");

installErrorBoundary();
inject();

// Wake the Render backend (GET /health) once per session, without blocking startup.
void wakeServer();
setMarks(perfRequested());

// Global 60fps Drafting-Lamp Grid Spotlight (disabled on touch / reduced-motion)
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  let lx = 0;
  let ly = 0;
  const applyLamp = (): void => {
    raf = 0;
    document.documentElement.style.setProperty("--lamp-x", `${lx}px`);
    document.documentElement.style.setProperty("--lamp-y", `${ly}px`);
    document.documentElement.style.setProperty("--lamp-on", "1");
  };
  window.addEventListener(
    "pointermove",
    (e: PointerEvent) => {
      if (e.pointerType === "touch" || reduced.matches) return;
      lx = Math.round(e.clientX);
      ly = Math.round(e.clientY);
      if (!raf) raf = requestAnimationFrame(applyLamp);
    },
    { passive: true },
  );
  window.addEventListener("pointerleave", () => {
    document.documentElement.style.setProperty("--lamp-on", "0");
  });
})();

const mountPlayground: Mount = (el) => {
  const layout = createLayout(el);
  let gone = false;
  let scene: BlochScene | null = null;
  let app: AppHandle | null = null;
  let vision: VisionHandle | null = null;
  let unsubscribeDocs: (() => void) | null = null;

  const drawer = new DocsDrawer({
    actions: {
      loadState: (thetaDeg, phiDeg, tUs = 0, note) => app?.loadPreset(thetaDeg, phiDeg, tUs, note),
      applyGate: (name) => app?.applyGateByName(name),
      setCamera: (preset) => app?.setCameraPreset(preset),
      setLayer: (key, on) => app?.setLayer(key, on),
      setNoise: (next) => app?.setNoise(next),
      measureNow: (source) => app?.measureNow(source),
      pulseControl: (target) => app?.pulseControl(target),
    },
  });
  el.append(drawer.element);
  layout.docsButton.addEventListener("click", () => drawer.open(layout.docsButton));

  const walkthrough = new SimulatorWalkthrough({
    root: el,
    getApp: () => app,
    drawer,
  });
  el.append(walkthrough.element, walkthrough.promptPill);
  layout.walkthroughButton.addEventListener("click", () => walkthrough.start());

  // Frame-rate readout for profiling. Open the page with ?perf, or press Shift+P.
  const perf = new PerfOverlay(() => ({
    render: scene?.stats,
    pixelRatio: scene?.pixelRatio,
    tracker:
      vision?.pipeline.status.state === "running"
        ? { fps: vision.pipeline.fps, detectMs: vision.pipeline.detectMs }
        : undefined,
  }));
  el.append(perf.element);
  if (perfRequested()) perf.show();
  const onKey = (event: KeyboardEvent): void => {
    const typing = (event.target as HTMLElement | null)?.closest("input, textarea, select");
    if (event.shiftKey && event.key === "P" && !typing) perf.toggle();
  };
  window.addEventListener("keydown", onKey);

  // The browser can take the graphics context away (driver reset, too many tabs).
  const notice = (text: string): void => {
    layout.stage.querySelector(".qv-notice")?.remove();
    if (!text) return;
    const p = document.createElement("p");
    p.className = "qv-fallback qv-notice";
    p.setAttribute("role", "status");
    p.textContent = text;
    layout.stage.append(p);
  };
  let restoreTimer: ReturnType<typeof setTimeout> | undefined;

  const applyDeepLink = (): void => {
    const params = parsePlayParams(window.location.hash);
    if (!params || !app) return;
    walkthrough.promptPill.hidden = true;
    app.loadPreset(params.theta ?? 0, params.phi ?? 0, params.t ?? 0, "Loaded from link");
  };

  const boot = async (): Promise<void> => {
    try {
      const created = await BlochScene.create(layout.stage);
      if (gone) {
        created.dispose();
        return;
      }
      scene = created;
      created.onContextChange((state) => {
        clearTimeout(restoreTimer);
        if (state === "restored") return notice("");
        notice("The 3D view lost its graphics context. Trying to bring it back…");
        restoreTimer = setTimeout(
          () => notice("Couldn't restore the 3D view. Reload the page. The sliders still work."),
          5000,
        );
      });
      app = startApp(layout.dock, created, layout.stage);
    } catch (error) {
      if (gone) return;
      // No WebGL: say so, but keep the numeric controls working.
      console.error(error);
      layout.stage.innerHTML =
        '<p class="qv-fallback">3D view unavailable: WebGL could not start in this browser. ' +
        "The controls below still work.</p>";
      const noScene: SceneLike = { setTarget: () => {}, snapTo: () => {} };
      app = startApp(layout.dock, noScene);
    }
    unsubscribeDocs = app.subscribe((snap) => drawer.updateState(snap));
    applyDeepLink();
    // Mounted last so the WebGL fallback above can't wipe it. The camera stays off until the user clicks.
    vision = startVision(layout.stage);
    attachGestures(vision, app, {}, (telemetry) => drawer.updateGesture(telemetry));
  };
  void boot();

  return () => {
    gone = true;
    clearTimeout(restoreTimer);
    window.removeEventListener("keydown", onKey);
    unsubscribeDocs?.();
    walkthrough.dispose();
    perf.dispose();
    vision?.pipeline.stop();
    app?.dispose();
    scene?.dispose();
  };
};

startRouter(root, {
  home: mountLanding,
  play: mountPlayground,
  resources: mountResources,
});

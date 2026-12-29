import { API_BASE_URL } from "./noise";

/** sessionStorage key: the backend is pinged at most once per browser tab session. */
export const WAKE_SESSION_KEY = "qv:backend-wake-sent";

/** Render free-tier cold starts can take a while, so give the ping a generous timeout. */
export const WAKE_TIMEOUT_MS = 12_000;

export interface WakeOptions {
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Pass null to disable the sessionStorage guard (tests). Defaults to window.sessionStorage. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
}

// Module-level guard, used when sessionStorage is unavailable (private mode, blocked storage).
let sentInThisPage = false;

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Test helper: forget that a ping was already sent from this page. */
export function resetWakeServerForTests(): void {
  sentInThisPage = false;
}

/**
 * Fire-and-forget GET to the backend health endpoint (GET /health) so a sleeping
 * Render free-tier server starts waking up while the visitor reads the homepage.
 *
 * - Runs at most once per browser session.
 * - Aborts after timeoutMs (default 12 s) and uses keepalive: true.
 * - Never throws and never logs: offline mode or local dev without a backend stays silent.
 *
 * Resolves to true when a ping was sent and the server answered OK, false otherwise.
 */
export async function wakeServer({
  baseUrl = API_BASE_URL,
  timeoutMs = WAKE_TIMEOUT_MS,
  fetchImpl,
  storage = defaultStorage(),
}: WakeOptions = {}): Promise<boolean> {
  try {
    const base = baseUrl.replace(/\/+$/, "");
    if (!base) return false;
    if (sentInThisPage) return false;
    try {
      if (storage?.getItem(WAKE_SESSION_KEY) === "1") {
        sentInThisPage = true;
        return false;
      }
    } catch {
      // Storage blocked: fall back to the module flag only.
    }
    sentInThisPage = true;
    try {
      storage?.setItem(WAKE_SESSION_KEY, "1");
    } catch {
      // Ignore quota / security errors.
    }

    const doFetch = fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
    if (!doFetch) return false;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await doFetch(base + "/health", {
        method: "GET",
        keepalive: true,
        signal: controller.signal,
      });
      return res.ok;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}

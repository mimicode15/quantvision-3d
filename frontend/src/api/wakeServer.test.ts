import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetWakeServerForTests, WAKE_SESSION_KEY, wakeServer } from "./wakeServer";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    data,
  };
}

const okFetch = () =>
  vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch & {
    mock: { calls: [string, RequestInit][] };
  };

beforeEach(() => {
  resetWakeServerForTests();
});

describe("wakeServer", () => {
  it("pings GET {base}/health once with keepalive and an abort signal", async () => {
    const fetchImpl = okFetch();
    const storage = memoryStorage();
    const sent = await wakeServer({ baseUrl: "https://api.test/", fetchImpl, storage });
    expect(sent).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.test/health");
    expect(init.method).toBe("GET");
    expect(init.keepalive).toBe(true);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(storage.data.get(WAKE_SESSION_KEY)).toBe("1");
  });

  it("does not ping twice in the same page", async () => {
    const fetchImpl = okFetch();
    const storage = memoryStorage();
    await wakeServer({ baseUrl: "https://api.test", fetchImpl, storage });
    const again = await wakeServer({ baseUrl: "https://api.test", fetchImpl, storage });
    expect(again).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not ping again in a new page load of the same session", async () => {
    const fetchImpl = okFetch();
    const storage = memoryStorage({ [WAKE_SESSION_KEY]: "1" });
    const sent = await wakeServer({ baseUrl: "https://api.test", fetchImpl, storage });
    expect(sent).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does nothing when no backend URL is configured", async () => {
    const fetchImpl = okFetch();
    const sent = await wakeServer({ baseUrl: "", fetchImpl, storage: memoryStorage() });
    expect(sent).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("swallows network errors silently", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(
      wakeServer({ baseUrl: "https://api.test", fetchImpl, storage: memoryStorage() }),
    ).resolves.toBe(false);
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it("aborts a slow request after the timeout", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const fetchImpl = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal = init.signal ?? undefined;
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    ) as unknown as typeof fetch;
    const pending = wakeServer({
      baseUrl: "https://api.test",
      fetchImpl,
      storage: memoryStorage(),
      timeoutMs: 12_000,
    });
    await vi.advanceTimersByTimeAsync(11_999);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal?.aborted).toBe(true);
    await expect(pending).resolves.toBe(false);
    vi.useRealTimers();
  });

  it("still works when sessionStorage throws", async () => {
    const fetchImpl = okFetch();
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    await expect(wakeServer({ baseUrl: "https://api.test", fetchImpl, storage })).resolves.toBe(
      true,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

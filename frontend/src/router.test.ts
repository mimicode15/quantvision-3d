import { describe, expect, it } from "vitest";
import { parsePlayParams, parseRoute } from "./router";

describe("parseRoute", () => {
  it("knows the playground", () => {
    expect(parseRoute("#/play")).toBe("play");
    expect(parseRoute("#play")).toBe("play");
    expect(parseRoute("#/play?x=1")).toBe("play");
  });

  it("knows the resources page", () => {
    expect(parseRoute("#/resources")).toBe("resources");
    expect(parseRoute("#resources")).toBe("resources");
    expect(parseRoute("#/resources?cat=labs")).toBe("resources");
  });

  it("falls back to home", () => {
    expect(parseRoute("")).toBe("home");
    expect(parseRoute("#/")).toBe("home");
    expect(parseRoute("#/nope")).toBe("home");
    expect(parseRoute("#/playground")).toBe("home");
  });
});

describe("parsePlayParams", () => {
  it("extracts clamped theta, phi, and t from hash query strings", () => {
    expect(parsePlayParams("#/play?theta=90&phi=45&t=60")).toEqual({
      theta: 90,
      phi: 45,
      t: 60,
    });
    expect(parsePlayParams("#/play?theta=250&phi=-45&t=-10")).toEqual({
      theta: 180,
      phi: 315,
      t: 0,
    });
    expect(parsePlayParams("#/play")).toBeNull();
  });
});

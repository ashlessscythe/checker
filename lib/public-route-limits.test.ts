import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./public-api-rate-limit";
import { consumeAll } from "./public-route-limits";
import { getClientIp } from "./request-ip";

describe("createRateLimiter.isLimited", () => {
  it("reports exhaustion without consuming", () => {
    const limiter = createRateLimiter(2, 60_000);
    expect(limiter.isLimited("a", 0)).toBe(false);
    limiter.tryConsume("a", 0);
    limiter.tryConsume("a", 1);
    expect(limiter.isLimited("a", 2)).toBe(true);
    expect(limiter.isLimited("a", 60_002)).toBe(false);
  });
});

describe("consumeAll", () => {
  it("fails when any limiter is exhausted", () => {
    const perKey = createRateLimiter(1, 60_000);
    const global = createRateLimiter(10, 60_000);
    expect(consumeAll([[perKey, "x"], [global, "g"]], 0)).toBe(true);
    expect(consumeAll([[perKey, "x"], [global, "g"]], 1)).toBe(false);
    expect(consumeAll([[perKey, "y"], [global, "g"]], 2)).toBe(true);
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    const req = new Request("http://x", {
      headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip, then unknown", () => {
    expect(getClientIp(new Request("http://x", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe("5.6.7.8");
    expect(getClientIp(new Request("http://x"))).toBe("unknown");
  });
});

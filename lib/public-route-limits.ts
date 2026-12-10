import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/public-api-rate-limit";
import { getClientIp } from "@/lib/request-ip";

/**
 * Rate limits for unauthenticated kiosk / visitor / vendor routes.
 * Per process only (see docs/TODO.md gap 4), so they slow abuse rather than stop it.
 * Kiosks in one lobby usually share an IP, so the per-IP caps are generous.
 */
type Limiter = ReturnType<typeof createRateLimiter>;

const TEN_MIN = 10 * 60_000;

export const publicRouteLimiters = {
  // Visitor self-registration sends an email to the typed address and to a host.
  kioskRegisterPerIp: createRateLimiter(40, TEN_MIN),
  kioskRegisterPerEmail: createRateLimiter(3, TEN_MIN),
  kioskRegisterGlobal: createRateLimiter(120, TEN_MIN),
  // Pending-confirmation email, keyed by pre-check token.
  pendingEmailPerToken: createRateLimiter(3, TEN_MIN),
  pendingEmailGlobal: createRateLimiter(200, TEN_MIN),
  // Host notification email, keyed by request id.
  notifyHostPerRequest: createRateLimiter(3, TEN_MIN),
  notifyHostGlobal: createRateLimiter(200, TEN_MIN),
  // Vendor kiosk: check-in creates users/punches, checkout accepts a 6-digit code.
  vendorCheckinPerIp: createRateLimiter(120, TEN_MIN),
  vendorCheckoutPerIp: createRateLimiter(120, TEN_MIN),
  // Failed checkout-code guesses, per IP and overall, to stop code enumeration.
  vendorCheckoutCodeFailPerIp: createRateLimiter(20, TEN_MIN),
  vendorCheckoutCodeFailGlobal: createRateLimiter(100, TEN_MIN),
  protocolTicketPerIp: createRateLimiter(60, TEN_MIN),
} satisfies Record<string, Limiter>;

export function tooManyRequests(
  message = "Too many requests. Please try again in a few minutes."
) {
  return NextResponse.json({ error: message }, { status: 429 });
}

/** Consumes one hit from every limiter (key per limiter); false if any is exhausted. */
export function consumeAll(
  checks: Array<[Limiter, string]>,
  now = Date.now()
): boolean {
  let allowed = true;
  for (const [limiter, key] of checks) {
    if (!limiter.tryConsume(key, now)) allowed = false;
  }
  return allowed;
}

export { getClientIp };

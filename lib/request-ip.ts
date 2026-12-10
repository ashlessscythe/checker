/**
 * Best-effort client IP for rate-limit keys. On Vercel the platform sets
 * x-forwarded-for / x-real-ip; locally there is usually none, so fall back
 * to a shared "unknown" bucket (the global limiters still apply).
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = req.headers.get("x-real-ip")?.trim();
  return real || "unknown";
}

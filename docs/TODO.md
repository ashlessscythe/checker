# TODO: pending changes and security gaps

## Instant permissions rollout: done 2026-12-10

Don't repeat this. Tony pushed the schema, linked the auth users and pushed `instant.perms.ts` on 2026-12-10.

- New logins are linked by `POST /api/auth/link-user`.
- `npm run link:auth-users` is safe to re-run. Rows that are already linked are skipped. Duplicate emails, including ones that differ only in case, are listed and left out.
- After changing `instant.perms.ts`, test it in the Instant dashboard sandbox, then run `npx instant-cli push perms`.

## Open security gaps

| # | Gap | Fix |
|---|-----|-----|
| 1 | Anonymous kiosk reads `users` (emails, barcodes) and `punches`, and creates `punches`, directly through the Instant client | Add a server-side kiosk check-in/lookup route, then lock `users`/`punches` view and create to admin |
| 2 | `visitorPrecheckRequests` is publicly readable, so its PII can be enumerated | Move the pre-check page reads and writes to server routes, then restrict the rules |
| 3 | ~~A user can edit their own `barcode`~~ | Fixed: rule live since 2026-12-10 |
| 4 | Rate limiters (`createRateLimiter`) are per process, so they are weaker on serverless | Use a shared store (Redis / Upstash / Instant) |
| 5 | ~~No restriction on creating new Instant attrs~~ | Fixed: rule live since 2026-12-10 |
| 6 | No CSP header (only nosniff, X-Frame-Options, Referrer-Policy) | Add a CSP in report-only mode first, then enforce |
| 7 | ~~Rate limits missing on the kiosk-register, `complete` and vendor routes~~ | Added in `lib/public-route-limits.ts` (also send-pending-email, notify-host, protocol-view-ticket, and failed vendor checkout codes). Unused `complete` route removed |
| 9 | ~~Anonymous pre-check edits could change a pending row's `token`/`email`/barcode~~ | Fixed: rule live since 2026-12-10 |
| 10 | Host-review links never expire (they stop working once the request is no longer pending) | Add an expiry to `signHostPrecheckReviewToken` if long-lived links become a concern |
| 8 | `users/import/template` GET is unauthenticated | Low risk (static CSV); guard it if it ever includes data |

## Housekeeping

- [ ] `npm run lint` fails locally with a module-resolution error (CI is fine)
- [ ] `scripts/seed-punches.ts` fails typecheck locally: `@faker-js/faker` not found in node_modules
- [ ] Review the npm install-scripts warning for esbuild, fsevents and unrs-resolver (`npm install-scripts ls`)
- [ ] The security changes have only been checked with tsc, tests and CI, not in a browser. Click through the admin pages, the kiosk and the pre-check flow after deploy.

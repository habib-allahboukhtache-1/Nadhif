# Nadhif Security Model (Phase 2)

## Trust boundaries

```
Browser (untrusted) ──publishable key + user JWT──▶ PostgREST ──▶ Postgres (RLS + RPCs)
Browser (untrusted) ──user JWT──────────────────▶ Storage   ──▶ storage.objects policies
Developer shell     ──secret key (never shipped)─▶ Admin/seed only
```

- The **publishable key** is public by design.
- The **secret key** bypasses RLS. It must never appear in the repo, the browser bundle, logs or screenshots. Only the explicit seed script reads it from the shell.
- The **server is the source of truth**: clients cannot set severity, priority, counts, statuses or ownership. `submit_report` recomputes everything.

## Threats and mitigations

| Threat                                   | Now (Phase 2)                                                                                                                                                                                                                                      | Deferred                                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Spam / mass reports**                  | Anonymous-first auth with Supabase Auth IP limits (30 anonymous sign-ins/hour default); per-user DB rate limits (10/h, 30/day); detection payload capped at 100 items / 256 KB; storage capped at 1.5 MB and WebP/JPEG only.                       | Cloudflare Turnstile on auth and report submit (Phase 6).                                                    |
| **Fake reports / photos**                | Community confirmations, flagging with auto-hide at 3 flags, moderator hide tools, before/after photos, event audit trail. Detection is still mocked, so severity is not trusted.                                                                  | Real ONNX model, before/after verification, hotspot recurrence (Phases 3 & 5).                               |
| **GPS spoofing**                         | Stated plainly: **browser GPS can be spoofed** (devtools, mock providers, rooted devices). We only validate ranges and accuracy, and never treat location as proof. Coordinates are one signal among photo, community confirmation and moderation. | Server-side plausibility checks (IP vs GPS, impossible speed), device attestation where available (Phase 6). |
| **Photo privacy (faces, plates, homes)** | EXIF/GPS is stripped by the canvas re-encode before upload; the flag/hide flow and moderator tools remove abusive content; photos are only shown on visible sites.                                                                                 | Face/plate blurring, private buckets with signed URLs, retention policy (Phase 6).                           |
| **Storage abuse**                        | Bucket size/MIME limits, folder ownership enforced by RLS, per-user report rate limits, public repo review.                                                                                                                                        | Quota alerts and automated abuse cleanup (Phase 6).                                                          |
| **Privilege escalation**                 | RLS on every table; no client write grants; `SECURITY DEFINER` functions pin `search_path = ''`; role column is not updatable by clients; moderator checks inside RPCs; internal helpers revoked from `anon`/`authenticated`.                      | Formal review in Phase 6.                                                                                    |
| **XSS**                                  | React escapes by default; no `dangerouslySetInnerHTML`; user text (notes) rendered as text.                                                                                                                                                        | CSP hardening (Phase 6).                                                                                     |
| **Secret leakage**                       | `.env*` ignored; only publishable keys in the app; secret key read from the shell for seeding; docs never print keys.                                                                                                                              | Secret scanning in CI (Phase 6).                                                                             |
| **RLS bypass via views**                 | `public_profiles` exposes only six safe columns and is the only definer view.                                                                                                                                                                      | Review in Phase 6.                                                                                           |
| **Rate-limit evasion**                   | Per-user limits; anonymous accounts are cheap to create, which is why IP-based Auth limits + future Turnstile matter.                                                                                                                              | Turnstile, IP heuristics (Phase 6).                                                                          |

## Photo bucket tradeoff (recorded decision)

Public read buckets (`report-photos`, `cleanup-photos`) keep the demo simple and zero-cost: no signed-URL round trips, images cache well, and judges can see the pipeline end to end. Privacy relies on client-side EXIF stripping, flagging/hiding and moderation.

**Alternative considered:** private buckets with short-lived signed URLs. Stronger privacy, but more moving parts, no CDN caching, and it makes the 60-site demo slower to load. Revisit in Phase 6 with face/plate blurring and a retention policy.

## RLS summary

- Every table has RLS enabled (proven by pgTAP).
- Public read only for non-hidden content.
- No `INSERT`/`UPDATE`/`DELETE` policies on domain tables → writes are impossible even if a grant were added by mistake.
- Storage: authenticated users may only write inside `<auth.uid()>/`.

## Test evidence

`supabase/tests/*.sql` (pgTAP, run with `pnpm db:test`) prove:

- anon and authenticated clients cannot insert/update sites, reports, events, ledger rows or cleanups directly;
- users cannot read or update another user's profile, and cannot change their own `role`;
- hidden sites/reports are invisible;
- storage uploads into another user's folder are rejected;
- rate limits, detection validation, photo ownership, dedupe, recurrence, claim limits, flag auto-hide and moderator-only tools behave as documented.

## Email auth notes (verified December 2026)

- Supabase's built-in email sender allows **2 emails per hour per project** on every plan; a custom SMTP server raises this.
- OTP requests are limited to one per 60 s per user; sign-ups/sign-ins to 30 per 5 min per IP.
- Anonymous sign-ins: 30 per hour per IP by default.
- Anonymous accounts are not deleted automatically. Phase 6 should add a cleanup job for stale anonymous users.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository or email the maintainer listed in the repo profile. Please do not open a public issue for vulnerabilities.

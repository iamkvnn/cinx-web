import { ADMIN, API, MAILPIT, WEB } from "../support/live";

/** Fails fast with a readable message when part of the local stack is down, instead of 50 timeouts. */
export default async function globalSetup() {
  const checks: [string, string][] = [
    ["web app", WEB],
    ["admin app", ADMIN],
    ["gateway", `${API}/courses?size=1`],
    ["auth service", `${new URL(API).origin}/.well-known/jwks.json`],
  ];
  const down: string[] = [];
  for (const [name, url] of checks) {
    const ok = await fetch(url).then((r) => r.ok).catch(() => false);
    if (!ok) down.push(`${name} (${url})`);
  }
  if (down.length) throw new Error(`live stack not up: ${down.join(", ")}. See claude-dev/2026-11-02-e2e-suite/state.md › Running.`);
  // only the registration journeys read codes from it, so a missing Mailpit warns instead of stopping the run
  if (!(await fetch(`${MAILPIT}/api/v1/info`).then((r) => r.ok).catch(() => false))) console.warn(`mailpit not reachable at ${MAILPIT}: registration specs will fail`);
}

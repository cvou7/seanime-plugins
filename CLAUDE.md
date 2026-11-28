# seanime-plugins

Two Seanime plugins: the tier list (`tiers/`) and later sequels (`sequels/`). Helpers both use are in
`shared/`. Docs, tickets and reports are in `docs/`; start with `docs/brief.md`.

## Rules

- **Writes go only to a confirmed account.** dronebat (ID 8407567) is always confirmed. The owner's real account
  (sorrowedwillow) is confirmed by the owner typing its name in the page. Never write to the real account, and
  never confirm it for the owner, without the owner's say-so in the thread. Live checks on it are read only.
- Test only in the test Seanime on `127.0.0.1:43311` (data in `.test-data`, never committed). The owner's
  own Seanime is not touched.
- No git push until the owner gives a remote. No UI libraries from a CDN at runtime.
- The brief's S1 rules apply to every plugin (write by list entry `id`, fresh reads, plain-JSON conversion).

## Run

- Test server: `pwsh -File restart-test-seanime.ps1`
- Build and install into the test server: `node tools/build.mjs`
  (writes `dist/` and a manifest with `isDevelopment: true` into `.test-data/extensions`).
- Load in development mode: restart the test server once, then use Reload on the plugin in
  Seanime's Extensions page after each build.
- Tests: `node --test tiers/test/*.test.ts` (Node 24, no dependencies).
- Live checks: `node tools/build.mjs --probe` adds a test-only Probe page that edits and reads dronebat;
  `--no-probe` removes it. Keep one Seanime tab per browser: plugin replies reach only one.
- Denshi check (hands-on): `pwsh -File tools/denshi-check.ps1`, then `-Done`. Denshi's UI only talks to port 43211.

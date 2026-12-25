# Agent Office

Walkable 3D office: appoint agents to departments, click a working agent's
screen to watch the work fullscreen, run the floor from the captain's chair,
send agents to town (lunch, promote the business, errands). Monthly
subscription product; bring your own keys (BYOK) — see
`src/lib/agent-office/config.ts`.

Built on the MIT-licensed Hermes Virtual Office base (see LICENSE). Hermes
wiring is being stripped in stages: (1) product config + department/captain
labels [done], (2) replace `src/lib/hermes/*` + `src/app/api/hermes/*` drivers
with BYOK provider drivers, (3) rooms for all nine departments, (4) accounts
+ subscription billing for the hosted version. No subscription-connect
(Codex/Claude Code) promise until terms are checked; API keys first.

# PRO+ Release Notes

---

## v2.2.3a — 2026-12-15

**Theme: Stability, performance, cleaner UX**

### Highlights

**AFK ping gate** — The bot no longer processes pings or DMs at all when AFK is off. Previously, every incoming DM/mention triggered log reads and writes even when nothing was happening. Now that path is skipped entirely until you turn AFK on.

**Idle status automation** — Go idle on Discord automatically after 5 minutes of no dashboard activity, then come back online the moment anyone visits. No more manually switching status when you step away.

**Big 5 full dispatch** — All 200+ Big 5 commands now route correctly. The command lookup set was previously a hardcoded list of ~80 names; it now derives from the full `CMD_REGISTRY` at startup.

**Join Server from dashboard** — New right-panel cards on the home page let you join any server by invite link or server ID directly from the dashboard, plus a live list of all servers you're in.

**Accounts page pre-login** — The multi-account manager is now fully accessible without logging in. Switch, add and delete accounts even from a fresh install before any password is set.

**Updater removed** — The built-in updater caused `Unexpected token '<'` errors when GitHub rate-limited the API. It's been removed. Update via `git pull && npm install` instead.

### Memory

- Heap reduced ~40–80 MB: Discord message/presence/reaction caches capped
- GC watchdog forces collection at 140 MB instead of waiting for the OOM wall
- Node.js heap limit lowered to 160 MB with `--expose-gc --optimize-for-size`
- All hot-path I/O is now async

---

## v2.2.2a — 2026-09-18

**Theme: Bug fixes, memory, visual polish**

- Fixed `v2.2.1a` stamp rendering as visible text on login/status pages
- Fixed "Network error" on all Extra Features buttons (missing API routes)
- Fixed updater `Unexpected token '<'` error (GitHub HTML response)
- Removed Online Status card from commands page
- OOM crash fix: `afk.json` cached, big5 set hoisted, requires moved out of hot path
- `--max-old-space-size=180` added

---

## v2.0.0d — earlier

Initial public release with full feature set:
multi-account, music, AI, RPC, quests, cloner, Big 5, dashboard.

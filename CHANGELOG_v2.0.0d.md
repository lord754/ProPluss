# Changelog

All notable changes to PRO+ are documented here.

---

## [2.2.3a] — 2026-12-15

### Added
- **Idle-on-no-dashboard** — bot switches to Discord idle status after 5 minutes of no dashboard activity; restores saved status when someone logs in
- **Join Server panel** on dashboard home — join by invite link or server ID; live guild list
- **Multi-Account Manager** accessible pre-login (no auth required for `/accounts`)
- Node.js LTS installation documented in README

### Fixed
- **AFK ping/DM handling**: pings and DMs are now completely ignored (no log, no reply, zero CPU) when AFK is **off** — previously the handler ran full log logic even when AFK was disabled
- **Big 5 command dispatch**: `_big5CmdsSet` was a hardcoded partial list (~80 commands); it now derives dynamically from `CMD_REGISTRY` so all 200+ commands are routable
- `/commands/extra-features` route crashed after updater removal (referenced `updater.CURRENT_VERSION`); now reads from `package.json`
- Pre-login accounts page: `switch` and `delete` API endpoints added to auth bypass so they work without a session

### Removed
- **Updater feature** — all updater routes, the `updater.js` require in `index.js`, and the Updater link from all nav menus

### Performance
- Discord message cache capped: `MessageManager: 50`, presence/reaction/voice-state caches zeroed
- AFK log reads cached in memory (`getLogData()`) — no more synchronous `fs.readFileSync` on every DM
- AFK log writes made async (`fs.writeFile` instead of `fs.writeFileSync`)
- GC watchdog: forces `global.gc()` when heap exceeds 140 MB
- Node.js flags: `--max-old-space-size=160 --expose-gc --optimize-for-size`

---

## [2.2.2a] — 2026-09-18

### Fixed
- `v2.2.1a` version stamp rendered as visible text on login/status pages (was placed after `</script>` tag)
- Online Status card removed from Commands page
- Buttons (AR2, AR1, toggles) returned "Network error" — missing `/api/extra-features/cmd`, `/state`, `/ar2`, `/antiafk`, `/tinfo` routes added
- Updater showed `Unexpected token '<'` — `getJson()` now detects HTML responses (GitHub rate-limit 403) before JSON.parse

### Performance
- `afk.json` now cached in memory with mtime-based invalidation — no disk read per message
- `new Set([...big5Cmds])` hoisted out of `messageCreate` (was rebuilt on every unrecognised command)
- Hot-path `require()` calls hoisted to module level
- `--max-old-space-size=180` added to start script

---

## [2.0.0d] — earlier

### Added
- Multi-account support with account switcher
- Lavalink music player
- OpenAI AI chat
- RPC (Rich Presence) editor
- Quest system
- Server cloner
- Welcome card with Canvas
- AFK system with DM logging
- Full Big 5 command suite (200+ commands)
- Express dashboard with EJS templates

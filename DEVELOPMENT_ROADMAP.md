# PRO+ Development Roadmap

> Last updated: 2026-12-15 · Current version: v2.2.3a

---

## Status Key

| Symbol | Meaning |
|---|---|
| ✅ | Shipped |
| 🔄 | In progress |
| 📋 | Planned |
| ❌ | Cancelled / won't do |

---

## Shipped (v2.2.x)

| Feature | Version | Notes |
|---|---|---|
| Multi-account manager (pre-login) | 2.2.3a | `/accounts` bypasses auth |
| Join Server by ID or invite | 2.2.3a | Dashboard home right panel |
| Idle-on-no-dashboard | 2.2.3a | 5-min inactivity → Discord idle |
| AFK ping/DM gate | 2.2.3a | No CPU cost when AFK is off |
| Big 5 full command dispatch | 2.2.3a | Derived from CMD_REGISTRY |
| Memory optimisation pass | 2.2.3a | Cache caps, async I/O, GC watchdog |
| Remove updater | 2.2.3a | Removed all updater routes/logic |
| AFK log memory cache | 2.2.2a | No sync disk reads in hot path |
| Click-blocking bug fix | 2.2.2a | Card-clone overlay removed on nav |
| Dashboard API routes fix | 2.2.2a | Missing /cmd /state /ar2 routes |
| OOM crash fix | 2.2.2a | --max-old-space-size, hoisted requires |

---

## Planned (v2.3.x)

| Feature | Priority | Description |
|---|---|---|
| Dashboard auth via Discord OAuth | High | Replace username/password with Discord login |
| Per-account AFK settings | Medium | Each account has its own AFK state |
| Webhook relay mode | Medium | Mirror messages across servers via webhooks |
| Auto-join back after kick | Low | Rejoin a server automatically after being kicked |
| Token health monitor | Low | Periodic check that all tokens are still valid |
| Plugin system | Low | Load extra command packs without editing big5.js |

---

## Cancelled / Won't Do

| Feature | Reason |
|---|---|
| Rust rewrite | No stable Discord user-token library in Rust; Node.js is fast enough with cache fixes |
| Built-in auto-updater | Removed — caused JSON parse crashes; use `git pull` instead |
| Online Status dashboard card | Removed — was duplicating existing status form |
| Status Rotator dashboard panel | Removed — use big5 `rstatus` command instead |

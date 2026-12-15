# PRO+ — Advanced Discord Selfbot Dashboard

> **v2.2.3a** · Node.js selfbot with a full web dashboard, 200+ commands, multi-account support, and low-memory optimisation for shared/budget hosting.

---

## Features

| Category | What it does |
|---|---|
| **Dashboard** | Express web UI — status, AFK, commands, music, AI chat, accounts, server tools |
| **Multi-Account** | Run multiple Discord tokens simultaneously; switch accounts from the dashboard |
| **Big 5 Commands** | 200+ selfbot commands — auto-reply, anti-GC, status rotator, profile tools, nukes, fun |
| **AFK System** | Auto-reply when mentioned; logs DMs/pings only while AFK is on |
| **Idle Auto-Status** | Bot goes idle when nobody is on the dashboard; restores saved status on login |
| **Music** | Lavalink-backed player — play, queue, loop, autoplay |
| **AI Chat** | OpenAI-powered chat via `/ai` |
| **Rich Presence** | Custom RPC configuration from the dashboard |
| **Quests** | Built-in quest/bounty system |
| **Server Tools** | Join by invite or server ID directly from the dashboard |
| **Memory Optimised** | Capped Discord cache, async I/O, GC watchdog — runs under 160 MB |

---

## Requirements

- **Node.js** 18 LTS or newer — [nodejs.org](https://nodejs.org)
- A Discord **user token** (selfbots use user tokens, not bot tokens)
- Optional: Lavalink server for music

---

## Quick Start

```bash
# 1. Clone
git clone https://github.com/lord754/ProPluss.git
cd ProPluss

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env — set APP_USER, APP_PASS, PREFIX

# 4. Run
npm start
# Dashboard available at http://localhost:3000
```

On first launch with no saved token, you are redirected to `/accounts` to add your Discord token. The bot starts automatically after adding one.

---

## Environment Variables (`.env`)

| Variable | Required | Description |
|---|---|---|
| `APP_USER` | ✅ | Dashboard login username |
| `APP_PASS` | ✅ | Dashboard login password |
| `PREFIX` | ✅ | Command prefix (e.g. `.`) |
| `PORT` | ❌ | Dashboard port (default `3000`) |
| `OPENAI_API_KEY` | ❌ | For `/ai` chat feature |
| `LAVALINK_WS` | ❌ | Lavalink WebSocket URL |
| `LAVALINK_REST` | ❌ | Lavalink REST URL |
| `LAVALINK_PASSWORD` | ❌ | Lavalink password |

---

## Dashboard Pages

| Path | Description |
|---|---|
| `/` | Home — status, uptime, join server tools |
| `/afk` | AFK toggle, reason, DM/ping log |
| `/accounts` | Multi-account manager (pre-login accessible) |
| `/commands` | Command reference |
| `/commands/rpc` | Rich Presence editor |
| `/commands/extra-features` | Extra feature toggles |
| `/ai` | AI chat interface |
| `/music` | Music player |
| `/quest` | Quests |
| `/spammer` | Bomber / spammer |
| `/server-cloner` | Server cloner |

---

## AFK Behaviour

- When AFK is **off**: pings and DMs are silently ignored — no log writes, no replies, zero CPU cost.
- When AFK is **on**: every DM/mention triggers a reply and optionally logs the message.
- Dashboard idle: if no one visits the dashboard for **5 minutes**, the bot's Discord status switches to **idle** automatically. It restores the saved status as soon as someone logs in.

---

## Memory & Performance

The start script runs Node with tuned flags:

```
node --max-old-space-size=160 --expose-gc --optimize-for-size index.js
```

- Heap capped at 160 MB — prevents OOM kills on 256 MB/512 MB hosts
- `--expose-gc` enables the built-in GC watchdog (fires when heap > 140 MB)
- Discord message cache limited to 50 messages/channel; presence, reaction and voice-state caches zeroed
- All disk I/O inside hot paths is async

---

## Commands (Big 5)

Use `.menu` or `.help <command>` in Discord for the full list. Categories:

- Auto Features — `agct`, `alw`, `arr`, `ar1`, `ar2`, `dreact`, `autoflood`, `mimic`, `blackify` …
- Profile — `setpfp`, `setbanner`, `setbio`, `setname`, `hypesquad`, `copyprofile` …
- Status — `rstatus`, `remoji`, `stream`, `setstatus`, `playing`, `watching` …
- Friends & Blocks — `friend`, `unfriend`, `block`, `fnick`, `mdm` …
- Server / Nuke — `massban`, `masskick`, `destroy`, `nukechannel` …
- Token Tools — `ct`, `tokuser`, `tpfp`, `tjoin` …
- Utility — `ping`, `whois`, `snipe`, `hostinfo`, `defw`, `tweet` …

---

## Disclaimer

This project uses a Discord user token which violates [Discord's Terms of Service](https://discord.com/terms). Use at your own risk. The authors accept no responsibility for account suspensions.

---

## License

ISC

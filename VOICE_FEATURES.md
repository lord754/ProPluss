# PRO+ Voice Features

> v2.2.3a

---

## Music Player (Lavalink)

Requires a running Lavalink server. Set these in `.env`:

```
LAVALINK_WS=ws://localhost:2333
LAVALINK_REST=http://localhost:2333
LAVALINK_PASSWORD=youshallnotpass
```

Each account gets its own **isolated queue** — switching accounts does not affect another account's playback.

### Dashboard Controls (`/music`)

- Play / Pause / Skip / Stop
- Volume control
- Loop modes: once, loop track, loop queue, repeat N times
- Autoplay (fills queue from related tracks)
- Queue display with history

### Commands

| Command | Description |
|---|---|
| `.play <query>` | Play a track or add to queue |
| `.skip` | Skip current track |
| `.stop` | Stop and clear queue |
| `.pause` / `.resume` | Pause/resume |
| `.volume <1-200>` | Set volume |
| `.loop` | Toggle loop mode |
| `.queue` | Show queue |
| `.nowplaying` | Show current track |

---

## Voice Channel

| Command | Description |
|---|---|
| `.vc <pos> <channel_id>` | Join a voice channel |
| `.vce` | Leave voice channel |
| `.vca` | Join all token voice channels |
| `triggertyping <duration>` | Show typing indicator for duration |
| `triggertypingoff` | Stop typing indicator |

---

## TTS (Text-to-Speech)

Enable TTS mode for a channel from the dashboard or via commands. When TTS is on for a channel, any non-command message is spoken aloud via gTTS.

---

## Notes

- Voice features require `@discordjs/voice`, `@discordjs/opus`, `opusscript`, and `ffmpeg-static` — all included in `package.json`
- Lavalink is optional; the music commands gracefully report an error if no Lavalink server is configured
- Per-account queue isolation means each `bootClient()` call gets its own Queue instance

require('dotenv').config();
require('dotenv').config({ path: require('path').join(__dirname, 'tokens.env'), override: false });
require('./logger').initLogger();
const accountManager = require('./accountManager');
const { Client, Options } = require('discord.js-selfbot-v13');
const fs = require('fs');
const path = require('path');

// ── Memory watchdog: force GC when heap exceeds 140 MB ───────────────────────
// Runs every 60s. Requires --expose-gc (added to start script below).
// If V8 GC is not exposed (old Node), falls back silently.
if (global.gc) {
    setInterval(() => {
        const used = process.memoryUsage().heapUsed / 1024 / 1024;
        if (used > 140) {
            global.gc();
        }
    }, 60_000);
}

// All running clients keyed by account index
const clients = new Map();

// clientRef.current = the client the dashboard currently controls
const clientRef = { current: null };

// Switch dashboard focus to an account — boots it if not already running
global.switchBotAccount = async (index) => {
    if (clients.has(index)) {
        // Already running — just switch the dashboard pointer
        clientRef.current = clients.get(index);
        console.log(`[Accounts] Switched dashboard to Account #${index} (already running)`);
        return;
    }
    // Not running yet — boot it
    const { accounts } = accountManager.getAccounts();
    const acc = accounts.find(a => a.index === index);
    if (!acc) throw new Error(`Account #${index} not found`);
    await bootClient(acc.token, index);
};

async function bootClient(token, accountIndex) {
    const Lavalink = require('./music/lavalink');
    // Each account gets its own isolated Queue instance (not the singleton)
    const Queue = require('./music/queue');
    const accountQueue = new (Queue.constructor || Object.getPrototypeOf(Queue).constructor)();
    // Queue module exports a singleton instance — create a fresh one per account
    const QueueClass = require('./music/queue').constructor;
    // Fallback: clone the queue class manually
    const { queues: _q, ...qProto } = Object.getPrototypeOf(Queue);
    const isolatedQueue = Object.create(Object.getPrototypeOf(Queue));
    isolatedQueue.queues = new Map();
    // Copy all methods
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(Queue))) {
        if (key !== 'constructor') isolatedQueue[key] = Queue[key].bind(isolatedQueue);
    }

    const _cacheOpts = Options?.cacheWithLimits ? Options.cacheWithLimits({
        MessageManager:     { maxSize: 50 },
        UserManager:        { maxSize: 200 },
        GuildMemberManager: { maxSize: 100 },
        PresenceManager:    { maxSize: 0 },
        VoiceStateManager:  { maxSize: 0 },
        ReactionManager:    { maxSize: 0 },
        ReactionUserManager:{ maxSize: 0 },
    }) : undefined;

    const client = new Client({
        checkUpdate: false,
        // Cap message cache: keep only last 50 messages per channel, sweep after 2 min
        // This is the single biggest memory saver — unlimited cache is the main leak
        ..._cacheOpts ? { makeCache: _cacheOpts } : {},
        messageCacheLifetime: 120,
        messageSweepInterval: 60,
    });
    client.ttsMap = new Map();
    client.accountIndex = accountIndex;

    let lavalink = null;
    if (process.env.LAVALINK_WS && process.env.LAVALINK_REST && process.env.LAVALINK_PASSWORD) {
        lavalink = new Lavalink({
            restHost: process.env.LAVALINK_REST,
            wsHost: process.env.LAVALINK_WS,
            password: process.env.LAVALINK_PASSWORD,
            clientName: process.env.CLIENT_NAME || 'PROPlus',
        });
    }

    const voiceStates = {};
    client.commands = new Map();
    client.lavalink = lavalink;
    client.queueManager = isolatedQueue;
    client.lavalinkVoiceStates = voiceStates;

    const allowedManager = require('./commands/allowedManager');
    const isAllowedUser = (userId) => allowedManager.isAllowed(userId);

    // Load commands fresh for this client
    const commandsPath = path.join(__dirname, 'commands');
    if (fs.existsSync(commandsPath)) {
        for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
            try {
                const command = require(path.join(commandsPath, file));
                if (command.name) client.commands.set(command.name, command);
            } catch (e) { console.error('Error loading command ' + file + ':', e); }
        }
    }

    client.on('ready', () => {
        console.log(`[Accounts] Account #${accountIndex} ready: ${client.user.tag}`);

        if (lavalink) lavalink.connect(client.user.id);

        const rpcManager = require('./commands/rpcManager');
        rpcManager.initialize(client);
        require('./commands/reactionManager').initialize(client);
        require('./commands/aiManager').initialize(client);
        require('./commands/mirrorManager').initialize(client);
        require('./commands/autoMsg').initialize(client);
        require('./commands/timedMsg').initialize(client);
        require('./commands/waifuManager').initialize(client);
        require('./commands/big5').initialize(client);

        // Auto-add the logged-in account's own user ID to its allowed list
        try {
            require('./commands/allowedManager').ensureSelfAllowed(client.user.id, accountIndex);
        } catch (e) {
            console.error('[AllowedManager] ensureSelfAllowed failed:', e.message);
        }

        // Heartbeat for this account (every 30 min to reduce CPU)
        setInterval(async () => {
            try {
                const rpc = require('./commands/rpcManager');
                await rpc.setPresence(client, rpc.loadData(client.accountIndex));
            } catch (e) {}
        }, 30 * 60 * 1000);

        // Register in map immediately so dashboard knows a boot is in progress
        clients.set(accountIndex, client);
        const { active } = accountManager.getAccounts();
        if (accountIndex === active) clientRef.current = client;
    });

    // Voice / Lavalink wiring
    if (lavalink) {
        client.ws.on('VOICE_STATE_UPDATE', (packet) => {
            if (packet.user_id !== client.user?.id) return;
            const g = packet.guild_id;
            if (!voiceStates[g]) voiceStates[g] = {};
            voiceStates[g].sessionId = packet.session_id;
            if (packet.channel_id) voiceStates[g].channelId = packet.channel_id;
        });

        client.ws.on('VOICE_SERVER_UPDATE', (packet) => {
            const g = packet.guild_id;
            if (!voiceStates[g]) voiceStates[g] = {};
            voiceStates[g].token = packet.token;
            voiceStates[g].endpoint = packet.endpoint;
        });

        lavalink.on('ready', () => console.log(`[Lavalink] Account #${accountIndex} session ready`));

        lavalink.on('event', async (evt) => {
            if (evt.type !== 'TrackEndEvent') return;
            if (evt.reason !== 'finished' && evt.reason !== 'loadFailed') return;
            const queue = isolatedQueue.get(evt.guildId);
            if (!queue) return;

            if (queue.nowPlaying) {
                const mode = queue.repeatMode || (queue.loop === 'track' ? 'loop' : queue.loop === 'queue' ? 'queue' : 'once');
                if (mode === 'loop') queue.songs.unshift(queue.nowPlaying);
                else if (mode === 'repeatN') {
                    queue.currentRepeat = (queue.currentRepeat || 0) + 1;
                    if (queue.currentRepeat < queue.repeatCount) queue.songs.unshift(queue.nowPlaying);
                    else { queue.currentRepeat = 0; queue.history.push(queue.nowPlaying); }
                } else if (mode === 'queue') { queue.history.push(queue.nowPlaying); queue.songs.push(queue.nowPlaying); }
                else queue.history.push(queue.nowPlaying);
            }

            let nextSong = isolatedQueue.getNext(evt.guildId);
            if (queue.autoplay && queue.songs.length < 5) {
                await isolatedQueue.fillAutoplayQueue(client, evt.guildId);
                if (!nextSong) nextSong = isolatedQueue.getNext(evt.guildId);
            }

            if (!nextSong) {
                await lavalink.destroyPlayer(evt.guildId);
                queue.currentRepeat = 0;
                isolatedQueue.delete(evt.guildId);
                if (queue.textChannel) queue.textChannel.send('```Queue finished```');
                return;
            }

            queue.nowPlaying = nextSong;
            const vs = voiceStates[evt.guildId];
            if (vs?.token && vs?.sessionId && vs?.endpoint) {
                try {
                    await lavalink.updatePlayer(evt.guildId, nextSong, vs, { volume: queue.volume, filters: queue.filters });
                    if (queue.textChannel) {
                        const m = queue.repeatMode || 'once';
                        let msg = '```\n╭─[ NOW PLAYING ]─╮\n\n';
                        msg += `  🎵 ${nextSong.info.title}\n  👤 ${nextSong.info.author}\n`;
                        if (m === 'loop') msg += `  🔂 Loop: infinite\n`;
                        else if (m === 'repeatN') msg += `  🔢 Repeat: ${queue.currentRepeat}/${queue.repeatCount}\n`;
                        else if (m === 'queue') msg += `  🔁 Loop: queue\n`;
                        msg += '\n╰──────────────────────────────────╯\n```';
                        queue.textChannel.send(msg);
                    }
                } catch (err) { console.error('[Auto-play Error]:', err); }
            }
        });

        lavalink.on('playerUpdate', (packet) => {
            const queue = isolatedQueue.get(packet.guildId);
            if (queue && packet.state) { queue.position = packet.state.position; queue.lastUpdate = Date.now(); }
        });
    }

    // AFK cooldowns isolated per account
    const afkCooldowns = new Map();
    setInterval(() => {
        const now = Date.now();
        for (const [id, t] of afkCooldowns) if (now - t > 3600000) afkCooldowns.delete(id);
    }, 6 * 3600000); // every 6h instead of 1h

    // ── In-memory AFK cache (avoid disk read on every message) ───────────────
    const afkPath = path.join(__dirname, 'data', 'afk.json');
    const logPath = path.join(__dirname, 'data', 'afklog.json');

    // In-memory log cache — avoids sync read on every DM/mention
    let _logCache = null;
    function getLogData() {
        if (_logCache !== null) return _logCache;
        try { _logCache = fs.existsSync(logPath) ? JSON.parse(fs.readFileSync(logPath, 'utf8')) : []; } catch { _logCache = []; }
        return _logCache;
    }
    function invalidateLogCache() { _logCache = null; }
    let _afkCache = null;
    let _afkCacheMtime = 0;
    function getAfkData() {
        try {
            const stat = fs.existsSync(afkPath) ? fs.statSync(afkPath).mtimeMs : 0;
            if (_afkCache === null || stat !== _afkCacheMtime) {
                _afkCache = stat ? JSON.parse(fs.readFileSync(afkPath, 'utf8')) : { isOn: false, reason: '', logsEnabled: false };
                _afkCacheMtime = stat;
            }
        } catch { _afkCache = { isOn: false, reason: '', logsEnabled: false }; }
        return _afkCache;
    }
    function invalidateAfkCache() { _afkCache = null; _afkCacheMtime = 0; }
    // Expose so other modules can invalidate after writing afk.json
    client._invalidateAfkCache = invalidateAfkCache;
    client._invalidateLogCache = invalidateLogCache;

    // ── Pre-built Set for big5 command lookup — derived from CMD_REGISTRY so it stays in sync ──
    const _big5CmdsSet = new Set(Object.keys(require('./commands/big5').CMD_REGISTRY || {}));

    // ── Hoist hot-path requires out of messageCreate ──────────────────────────
    const mimicMgr = require('./commands/mimicManager');
    const igMgr    = require('./commands/igManager');
    const ytMgr    = require('./commands/ytManager');
    const calcMgr  = require('./commands/calculator');
    const currMgr  = require('./commands/currency');
    const qrMgr    = require('./commands/qrManager');
    const ipMgr    = require('./commands/ip');
    const clipMgr  = require('./commands/clipboardManager');
    const big5Mgr  = require('./commands/big5');

    client.on('guildMemberAdd', async member => {
        try {
            const welcomerManager = require('./commands/welcomerManager');
            const data = welcomerManager.loadData();
            
            // Check if welcomer is globally enabled
            if (data.config?.enabled === false) return;
            
            const setup = welcomerManager.getSetup(member.guild.id);
            if (!setup?.channelId) return;
            const channel = member.guild.channels.cache.get(setup.channelId);
            if (!channel) return;
            if (setup.welcomeType === 'text') {
                let txt = (setup.textMessage || 'hey {user} welcome to {server}')
                    .replace(/{user}/g, `<@${member.user.id}>`).replace(/{server}/g, member.guild.name).replace(/{count}/g, member.guild.memberCount);
                await channel.send(txt);
            } else {
                const { createCanvas, loadImage } = require('canvas');
                const dataDir = path.join(__dirname, 'data');
                let bgPath = path.join(__dirname, 'dashboard', 'public', 'welcome.jpg');
                for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
                    const cp = path.join(dataDir, `welcome${ext}`);
                    if (fs.existsSync(cp)) { bgPath = cp; break; }
                }
                const canvas = createCanvas(1024, 450);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(await loadImage(bgPath), 0, 0, 1024, 450);
                ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, 1024, 450);
                const cleanGuild = member.guild.name.replace(/[^\x00-\x7F]/g, '').trim() || 'Server';
                let cleanUser = member.user.username.replace(/[^\x00-\x7F]/g, '').trim() || 'User';
                if (member.user.discriminator && member.user.discriminator !== '0') cleanUser += `#${member.user.discriminator}`;
                let userColor = setup.textcolor || '#ffffff';
                if (/^[0-9A-Fa-f]{6}$/.test(userColor)) userColor = '#' + userColor;
                ctx.textAlign = 'center';
                let startY = 290;
                for (const line of (setup.cardMessage || 'WELCOME TO {server}\n{user}\nMember #{count}').split('\n')) {
                    const parsed = line.replace(/{server}/gi, cleanGuild).replace(/{user}/gi, cleanUser).replace(/{count}/gi, member.guild.memberCount.toString());
                    if (line.toLowerCase().includes('{user}')) { ctx.font = 'bold 50px Arial'; ctx.fillStyle = userColor; startY += 10; }
                    else { ctx.font = 'bold 36px Arial'; ctx.fillStyle = '#ffffff'; }
                    ctx.fillText(parsed, 512, startY); startY += 45;
                }
                const avatar = await loadImage(member.user.displayAvatarURL({ format: 'png', size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png');
                ctx.save(); ctx.beginPath(); ctx.arc(512, 140, 90, 0, Math.PI * 2, true); ctx.closePath(); ctx.clip();
                ctx.drawImage(avatar, 422, 50, 180, 180); ctx.restore();
                ctx.beginPath(); ctx.arc(512, 140, 90, 0, Math.PI * 2, true); ctx.lineWidth = 8; ctx.strokeStyle = userColor; ctx.stroke();
                await channel.send({ files: [{ attachment: canvas.toBuffer('image/png'), name: 'welcome.png' }] });
            }
        } catch (e) { console.error('Welcomer Error:', e); }
    });

    client.on('messageCreate', async (message) => {
        try {
            if (!message.author) return;
            mimicMgr.handle(message, client);

            const mentionsMe = message.mentions.users.has(client.user.id);
            const isDm = message.channel.type === 'DM';

            // ── Only process pings/DMs when AFK is ON ────────────────────────
            // When the bot is active (AFK off), skip all mention/DM handling
            // to save CPU — no log writes, no AFK replies.
            if ((mentionsMe || isDm) && message.author.id !== client.user.id) {
                const afkData = getAfkData();
                if (afkData.isOn) {
                    if (afkData.logsEnabled) {
                        let logs = getLogData();
                        let c = message.content
                            .replace(/<@!?(\d+)>/g, (m, id) => { const u = client.users.cache.get(id); return u ? `@${u.username}` : m; })
                            .replace(/<@&(\d+)>/g, (m, id) => { const r = message.guild?.roles.cache.get(id); return r ? `@${r.name}` : m; })
                            .replace(/<#(\d+)>/g, (m, id) => { const ch = client.channels.cache.get(id); return ch ? `#${ch.name}` : m; })
                            .replace(/<a?:(\w+):(\d+)>/g, ':$1:');
                        logs.unshift({ id: Date.now().toString(), user: message.author.tag, userId: message.author.id, channel: isDm ? 'DM' : message.channel.name || 'Unknown', guild: message.guild?.name || 'Direct Message', content: c, time: new Date().toLocaleString(), link: message.url });
                        if (logs.length > 50) logs.length = 50;
                        fs.writeFile(logPath, JSON.stringify(logs, null, 2), () => {});
                    }
                    const now = Date.now(), last = afkCooldowns.get(message.author.id) || 0, start = afkData.startTime || 0;
                    if (now - last >= 5 * 60 * 1000 || last < start) {
                        try { await message.reply(afkData.reason || "I'm currently AFK."); afkCooldowns.set(message.author.id, now); } catch (e) {}
                    }
                }
                // AFK is off — silently ignore pings/DMs, no log, no reply
            }

            if (isAllowedUser(message.author.id)) {
                if (await igMgr.handle(message)) return;
                if (await ytMgr.handle(message)) return;
                if (await calcMgr.handle(message)) return;
                if (await currMgr.handle(message)) return;
                if (await qrMgr.handle(message, client, true)) return;
                if (await ipMgr.handle(message)) return;
                if (message.guild && client.ttsMap?.has(message.guild.id)) {
                    const prefix = process.env.PREFIX || '!';
                    if (message.channel.id === client.ttsMap.get(message.guild.id) && !message.content.startsWith(prefix)) {
                        const tts = client.commands.get('tts');
                        if (tts?.speak) try { await tts.speak(message, client); } catch (e) {}
                    }
                }
            }

            const prefix = process.env.PREFIX || '!';
            if (!message.content.startsWith(prefix)) return;
            const args = message.content.slice(prefix.length).trim().split(/ +/);
            const commandName = args.shift().toLowerCase();
            if (!isAllowedUser(message.author.id)) return;

            const command = client.commands.get(commandName);
            if (!command) {
                // Try big5 commands
                if (_big5CmdsSet.has(commandName)) {
                    try { await big5Mgr.execute(message, args, client); } catch (e) { console.error('[Big5]', e.message); }
                    return;
                }
                const responseText = clipMgr.getResponse(commandName);
                if (responseText) {
                    const refId = message.reference?.messageId || null;
                    if (message.author.id === client.user.id) { try { await message.delete(); } catch (e) {} }
                    else if (message.guild?.me.permissionsIn(message.channel).has('MANAGE_MESSAGES')) { try { await message.delete(); } catch (e) {} }
                    if (refId) {
                        try { const rm = await message.channel.messages.fetch(refId); await (rm ? rm.reply({ content: responseText, allowedMentions: { repliedUser: true } }) : message.channel.send(responseText)); } catch (e) { await message.channel.send(responseText); }
                    } else { await message.channel.send(responseText); }
                    return;
                }
                return;
            }
            await command.execute(message, args, client);
        } catch (error) { console.error('Error in messageCreate:', error); }
    });

    // Register immediately so dashboard loading page sees the client before ready fires
    clients.set(accountIndex, client);
    const { active: _active } = accountManager.getAccounts();
    if (accountIndex === _active) clientRef.current = client;

    await client.login(token);
    return client;
}

function errCode(e) {
    const msg = (e && (e.message || String(e))) || '';
    const code = (e && e.code) || '';
    if (code === 'TOKEN_INVALID' || msg.includes('TOKEN_INVALID')) return 'Err:0 Invalid token provided';
    if (msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND')) return 'Err:1 Cannot connect — network/host unreachable';
    if (msg.includes('Lavalink') || msg.includes('lavalink')) return 'Err:2 Lavalink error: ' + msg;
    if (msg.includes('quest') || msg.includes('Quest') || msg.includes('bounty')) return 'Err:3 Quest/Bounty error: ' + msg;
    if (msg.includes('DISALLOWED_INTENTS')) return 'Err:4 Disallowed intents';
    if (msg.includes('rate limit') || msg.includes('429')) return 'Err:5 Rate limited by Discord';
    return 'Err:99 ' + msg;
}
process.on('unhandledRejection', (reason) => { console.error('[Anti-Crash]', errCode(reason)); });
process.on('uncaughtException', (error) => { console.error('[Anti-Crash]', errCode(error)); });
process.on('uncaughtExceptionMonitor', (error) => { console.error('[Anti-Crash]', errCode(error)); });

// Boot dashboard first (Express stays running forever)
const dashboard = require('./dashboard/index');
dashboard(clientRef, clients);

// v2.2.3a

// Boot ALL saved accounts simultaneously (skip if none — dashboard handles setup)
const { accounts, active: activeIdx } = accountManager.getAccounts();
if (accounts.length === 0) {
    console.log('[Accounts] No tokens found. Dashboard is running — add a token via the Accounts page.');
} else {
    console.log(`[Accounts] Booting ${accounts.length} account(s). Active dashboard: #${activeIdx}`);
    for (const acc of accounts) {
        if (!acc.token || !acc.token.trim()) { console.log(`[Accounts] Skipping Account #${acc.index} — empty token`); continue; }
        bootClient(acc.token, acc.index).catch(e => console.error(`[Accounts] Failed to boot Account #${acc.index}:`, errCode(e)));
    }
}

// Expose bootClient globally so dashboard can trigger it after first token add
global.bootClient = bootClient;

// v2.2.2a

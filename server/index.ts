// Signal Room co-op server: hosts the browser build and runs authoritative rooms.
// Case truth and role-private evidence never leave the server unfiltered.
import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { applyAction, createGame, otherVariant, tick, viewFor } from '../shared/engine';
import type { Action, Actor, GameState, Role, VariantId } from '../shared/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const GRACE_MS = 5000;

interface Player {
  token: string;
  name: string;
  role: Role;
  socketId?: string;
  connected: boolean;
  disconnectedAt?: number;
  host: boolean;
  spectator?: boolean;
}

interface RoomT {
  code: string;
  players: Player[];
  state?: GameState;
  round: number;
  lastVariant?: VariantId;
  soloContinued: boolean;
  createdAt: number;
}

const rooms = new Map<string, RoomT>();
const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: true } });

app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));
const dist = path.resolve(__dirname, '../dist');
app.use(express.static(dist, { maxAge: '1h', index: false }));
app.get(/^\/(?!socket\.io).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));

// Room codes avoid ambiguous characters (0/O, 1/I/L) so they are easy to read aloud.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => {
  let c = '';
  do c = Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
  while (rooms.has(c));
  return c;
};

function lobbyPayload(r: RoomT) {
  return {
    code: r.code,
    round: r.round,
    started: !!r.state && r.state.stage !== 'debrief',
    finished: r.state?.stage === 'debrief',
    soloContinued: r.soloContinued,
    paused: r.state?.paused ?? false,
    pauseReason: r.state?.pauseReason,
    players: r.players.map((p) => ({ name: p.name, role: p.role, connected: p.connected, host: p.host, spectator: !!p.spectator })),
  };
}

function actorFor(r: RoomT, p: Player): Actor {
  if (r.soloContinued && !p.spectator) return 'solo';
  return p.role;
}

function broadcast(r: RoomT) {
  const lobby = lobbyPayload(r);
  for (const p of r.players) {
    if (!p.socketId || !p.connected) continue;
    const s = io.sockets.sockets.get(p.socketId);
    if (!s) continue;
    s.emit('lobby', lobby);
    if (r.state) {
      // spectators (rejoined after a solo conversion) see the debrief only
      if (p.spectator && r.state.stage !== 'debrief') s.emit('view', null);
      else s.emit('view', viewFor(r.state, actorFor(r, p)));
    }
  }
}

function presenceCheck(r: RoomT) {
  if (!r.state || r.state.stage === 'debrief' || r.soloContinued) return;
  const missing = r.players.find((p) => !p.spectator && !p.connected && p.disconnectedAt && Date.now() - p.disconnectedAt > GRACE_MS);
  const shouldPause = !!missing || r.players.filter((p) => !p.spectator).length < 2;
  if (shouldPause && !r.state.paused) {
    r.state = { ...r.state, paused: true, pauseReason: missing ? `${missing.role === 'employee' ? 'EMPLOYEE' : 'IT TRAINEE'} RECONNECTING` : 'Waiting for a second player', revision: r.state.revision + 1 };
    broadcast(r);
  } else if (!shouldPause && r.state.paused) {
    r.state = { ...r.state, paused: false, pauseReason: undefined, revision: r.state.revision + 1 };
    broadcast(r);
  }
}

// Authoritative clock: 4 ticks a second for every active room.
let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = (now - last) / 1000;
  last = now;
  for (const r of rooms.values()) {
    presenceCheck(r);
    if (!r.state) continue;
    const before = r.state.revision;
    r.state = tick(r.state, dt);
    if (r.state.revision !== before && (r.state.revision % 2 === 0 || r.state.stage === 'debrief')) broadcast(r);
  }
  // forget idle rooms after 6 hours
  for (const [code, r] of rooms) if (now - r.createdAt > 6 * 3600_000 && r.players.every((p) => !p.connected)) rooms.delete(code);
}, 250);

io.on('connection', (socket: Socket) => {
  let room: RoomT | undefined;
  let me: Player | undefined;

  const reply = (ack: unknown, payload: unknown) => typeof ack === 'function' && (ack as (x: unknown) => void)(payload);

  socket.on('room:create', ({ name, token }: { name: string; token: string }, ack) => {
    const code = newCode();
    room = { code, players: [], round: 0, soloContinued: false, createdAt: Date.now() };
    me = { token, name: (name || 'Player').slice(0, 24), role: 'employee', socketId: socket.id, connected: true, host: true };
    room.players.push(me);
    rooms.set(code, room);
    socket.join(code);
    reply(ack, { ok: true, code, role: me.role });
    broadcast(room);
  });

  socket.on('room:join', ({ code, name, token }: { code: string; name: string; token: string }, ack) => {
    const r = rooms.get(String(code || '').toUpperCase().trim());
    if (!r) return reply(ack, { ok: false, error: 'No room with that code.' });
    const existing = r.players.find((p) => p.token === token);
    if (existing) {
      // reconnect to the same role
      existing.socketId = socket.id;
      existing.connected = true;
      existing.disconnectedAt = undefined;
      room = r; me = existing;
    } else {
      const active = r.players.filter((p) => !p.spectator);
      if (active.length >= 2 || r.soloContinued) {
        me = { token, name: (name || 'Player').slice(0, 24), role: 'trainee', socketId: socket.id, connected: true, host: false, spectator: true };
      } else {
        const taken = new Set(active.map((p) => p.role));
        me = { token, name: (name || 'Player').slice(0, 24), role: taken.has('employee') ? 'trainee' : 'employee', socketId: socket.id, connected: true, host: false };
      }
      r.players.push(me);
      room = r;
    }
    socket.join(r.code);
    reply(ack, { ok: true, code: r.code, role: me.role, spectator: !!me.spectator });
    presenceCheck(r);
    broadcast(r);
  });

  socket.on('room:swap', (_: unknown, ack) => {
    if (!room || !me?.host) return reply(ack, { ok: false, error: 'Only the host can swap roles.' });
    if (room.state && room.state.stage !== 'debrief') return reply(ack, { ok: false, error: 'Swap roles between rounds.' });
    for (const p of room.players) if (!p.spectator) p.role = p.role === 'employee' ? 'trainee' : 'employee';
    reply(ack, { ok: true });
    broadcast(room);
  });

  socket.on('room:start', ({ guided, difficulty }: { guided?: boolean; difficulty?: number }, ack) => {
    if (!room || !me?.host) return reply(ack, { ok: false, error: 'Only the host can start.' });
    const active = room.players.filter((p) => !p.spectator);
    if (active.length < 2) return reply(ack, { ok: false, error: 'Co-op needs exactly two players.' });
    // first round teaches with the compromise case; later rounds alternate the evidence
    const variant: VariantId = room.lastVariant ? otherVariant(room.lastVariant) : 'B';
    room.lastVariant = variant;
    room.round += 1;
    room.soloContinued = false;
    const d = Math.min(5, Math.max(1, Math.round(Number(difficulty) || 2))) as 1 | 2 | 3 | 4 | 5;
    room.state = createGame({ mode: 'coop', variant, guided: guided ?? room.round === 1, difficulty: d });
    reply(ack, { ok: true });
    broadcast(room);
  });

  socket.on('room:continueSolo', (_: unknown, ack) => {
    if (!room || !me?.host || !room.state) return reply(ack, { ok: false, error: 'Only the host can do that.' });
    if (!room.state.paused) return reply(ack, { ok: false, error: 'Your partner is still here.' });
    // irreversible for this round: merge both roles' knowledge under the host
    const s = structuredClone(room.state);
    for (const id of Object.keys(s.discovered)) {
      const times = Object.values(s.discovered[id]).map(Number);
      s.discovered[id].solo = Math.min(...times);
    }
    for (const src of Object.keys(s.inspected) as Array<keyof typeof s.inspected>) s.inspected[src] = [...(s.inspected[src] ?? []), 'solo'];
    s.mode = 'solo';
    s.paused = false;
    s.pauseReason = undefined;
    s.history.push({ seq: s.history.length + 1, at: s.clock, kind: 'system', text: `${me.name} continued solo. Both roles' evidence is now visible to them; co-op scoring ends.`, stamp: 'SOLO' });
    s.revision += 1;
    room.state = s;
    room.soloContinued = true;
    for (const p of room.players) if (p !== me) p.spectator = true;
    reply(ack, { ok: true });
    broadcast(room);
  });

  socket.on('action', (action: Action, ack) => {
    if (!room?.state || !me || me.spectator) return reply(ack, { ok: false, error: 'Not in a running game.' });
    if (room.state.paused && !['HINT'].includes(action.type)) return reply(ack, { ok: false, error: room.state.pauseReason ?? 'Paused.' });
    // the server decides who you are: role is never taken from the client
    const a: Action = { ...action, role: actorFor(room, me), actorId: me.name, actionId: `${me.token}:${action.actionId}` };
    const res = applyAction(room.state, a);
    room.state = res.state;
    reply(ack, { ok: res.ok, message: res.message, duplicate: res.duplicate });
    if (!res.duplicate) broadcast(room);
  });

  socket.on('pose', (pose: { p: number[]; r: number; look?: string }) => {
    if (!room || !me) return;
    socket.to(room.code).emit('pose', { role: me.role, name: me.name, ...pose });
  });

  socket.on('disconnect', () => {
    if (!room || !me) return;
    me.connected = false;
    me.disconnectedAt = Date.now();
    broadcast(room);
  });
});

http.listen(PORT, () => {
  console.log(`Signal Room server on http://localhost:${PORT}`);
});

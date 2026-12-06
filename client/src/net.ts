import { io, type Socket } from 'socket.io-client';
import type { Action, ClientView } from '@shared/types';
import type { Lobby, PartnerPose } from './store';

const TOKEN_KEY = 'signal-room:token';
export const playerToken = (() => {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t) { t = crypto.randomUUID(); localStorage.setItem(TOKEN_KEY, t); }
  return t;
})();

type Ack = { ok: boolean; message?: string; error?: string; code?: string; role?: 'employee' | 'trainee'; spectator?: boolean; duplicate?: boolean };

class Net {
  socket?: Socket;
  private viewCb?: (v: ClientView | null) => void;
  private lobbyCb?: (l: Lobby) => void;
  private poseCb?: (p: PartnerPose) => void;
  status: 'idle' | 'connecting' | 'online' | 'offline' = 'idle';
  private pending = new Map<string, Action>();
  private lastJoin?: { code: string; name: string };

  connect() {
    if (this.socket) return this.socket;
    this.status = 'connecting';
    const s = io({ transports: ['websocket', 'polling'], reconnectionDelay: 500 });
    s.on('connect', () => {
      this.status = 'online';
      // reconnect to the same seat, then retry anything unacknowledged (dedupe makes it safe)
      if (this.lastJoin) s.emit('room:join', { ...this.lastJoin, token: playerToken }, () => {
        for (const a of this.pending.values()) s.emit('action', a, () => this.pending.delete(a.actionId));
      });
    });
    s.on('disconnect', () => { this.status = 'offline'; });
    s.on('view', (v) => this.viewCb?.(v));
    s.on('lobby', (l) => this.lobbyCb?.(l));
    s.on('pose', (p) => this.poseCb?.(p));
    this.socket = s;
    return s;
  }

  private call<T = Ack>(ev: string, payload: unknown, timeout = 6000): Promise<T> {
    const s = this.connect();
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, error: 'The server did not answer. Check the connection.' } as T), timeout);
      s.emit(ev, payload, (res: T) => { clearTimeout(timer); resolve(res); });
    });
  }

  async create(name: string) {
    const r = await this.call('room:create', { name, token: playerToken });
    if (r.ok && r.code) this.lastJoin = { code: r.code, name };
    return r;
  }
  async join(code: string, name: string) {
    const r = await this.call('room:join', { code, name, token: playerToken });
    if (r.ok && r.code) this.lastJoin = { code: r.code, name };
    return r;
  }
  start(guided: boolean, difficulty?: number) { return this.call('room:start', { guided, difficulty: difficulty ?? Number(localStorage.getItem('signal-room:diff') || 2) }); }
  swap() { return this.call('room:swap', {}); }
  continueSolo() { return this.call('room:continueSolo', {}); }
  async action(a: Action) {
    this.pending.set(a.actionId, a);
    const r = await this.call('action', a);
    if (r.ok !== undefined) this.pending.delete(a.actionId);
    return { ok: r.ok, message: r.message ?? r.error, duplicate: r.duplicate };
  }
  pose(p: { p: number[]; r: number; look?: string }) { this.socket?.emit('pose', p); }
  onView(cb: (v: ClientView | null) => void) { this.viewCb = cb; }
  onLobby(cb: (l: Lobby) => void) { this.lobbyCb = cb; }
  onPose(cb: (p: PartnerPose) => void) { this.poseCb = cb; }
}

export const net = new Net();

# Pedro – Next.js 14 MVP (SSE + Vercel KV)

Árbol del proyecto y archivos clave. Copiá tal cual.

```
pedro-next/
  package.json
  tsconfig.json
  next.config.js
  vercel.json
  .eslintrc.json
  .env.example
  app/
    layout.tsx
    page.tsx
    room/
      [roomId]/page.tsx
    api/
      session/route.ts
      rooms/route.ts
      rooms/[roomId]/join/route.ts
      rooms/[roomId]/cmd/route.ts
      ws/route.ts
  lib/
    store/kv.ts
    realtime/sse.ts
    game/
      types.ts
      state.ts
      deck.ts
      rules.ts
      actions.ts
  README.md
```

---

## package.json

```json
{
  "name": "pedro-next",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "playwright test"
  },
  "dependencies": {
    "@upstash/redis": "^1.31.6",
    "cookie": "^0.6.0",
    "next": "14.2.5",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "uuid": "^9.0.1",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/cookie": "^0.6.0",
    "@types/node": "^20.14.9",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "eslint": "^8.57.0",
    "eslint-config-next": "14.2.5",
    "typescript": "^5.5.4",
    "@playwright/test": "^1.45.0"
  }
}
```

## tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM"],
    "jsx": "preserve",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": true,
    "resolveJsonModule": true,
    "types": ["@types/node"],
    "paths": {
      "@/lib/*": ["lib/*"],
      "@/game/*": ["lib/game/*"]
    }
  },
  "exclude": ["node_modules"],
  "include": ["app", "lib", "next-env.d.ts"]
}
```

## next.config.js

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { allowedOrigins: ["*"] } }
};
module.exports = nextConfig;
```

## vercel.json

```json
{
  "routes": [
    { "src": "/api/ws", "dest": "/api/ws", "headers": { "Cache-Control": "no-cache" } }
  ]
}
```

## .env.example

```bash
KV_REST_API_URL=
KV_REST_API_TOKEN=
SESSION_SECRET=change_me
```

---

## app/layout.tsx

```tsx
export const metadata = { title: "Pedro" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0 }}>{children}</body>
    </html>
  );
}
```

## app/page.tsx

```tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Page() {
  const [roomId, setRoomId] = useState('');
  const [name, setName] = useState('');
  const router = useRouter();

  async function createRoom() {
    const r = await fetch('/api/rooms', { method: 'POST' });
    const j = await r.json();
    const id = j.roomId;
    await fetch(`/api/rooms/${id}/join`, { method: 'POST', body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' } });
    router.push(`/room/${id}`);
  }

  async function joinRoom() {
    const id = roomId.trim();
    await fetch(`/api/rooms/${id}/join`, { method: 'POST', body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' } });
    router.push(`/room/${id}`);
  }

  return (
    <div style={{ maxWidth: 560, margin: '48px auto', padding: 16 }}>
      <h1>Pedro</h1>
      <div style={{ display: 'grid', gap: 12 }}>
        <input placeholder="Tu nombre" value={name} onChange={e => setName(e.target.value)} />
        <button onClick={createRoom} disabled={!name}>Crear sala</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <input placeholder="roomId" value={roomId} onChange={e => setRoomId(e.target.value)} />
          <button onClick={joinRoom} disabled={!name || !roomId}>Unirse</button>
        </div>
      </div>
    </div>
  );
}
```

## app/room/[roomId]/page.tsx

```tsx
'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuid } from 'uuid';

type Event = { n: number; type: string; data: any };

type Snapshot = any;

export default function Room({ params }: { params: { roomId: string } }) {
  const { roomId } = params;
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [since, setSince] = useState(0);
  const es = useRef<EventSource | null>(null);

  useEffect(() => {
    const url = `/api/ws?roomId=${encodeURIComponent(roomId)}&since=${since}`;
    const s = new EventSource(url);
    es.current = s;
    s.addEventListener('room_state', (e: MessageEvent) => {
      const d = JSON.parse(e.data);
      setSnap(d.snapshot);
      setSince(d.version);
    });
    s.addEventListener('event_log', (e: MessageEvent) => {
      const ev = JSON.parse(e.data) as Event;
      setSince(ev.n);
    });
    s.addEventListener('resync_required', (e: MessageEvent) => {
      const d = JSON.parse(e.data);
      setSince(d.latestVersion);
      s.close();
      setTimeout(() => location.reload(), 50);
    });
    return () => s.close();
  }, [roomId]);

  async function cmd(type: string, payload: any = {}) {
    await fetch(`/api/rooms/${roomId}/cmd`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, payload, commandId: uuid() }) });
  }

  if (!snap) return <div style={{ padding: 24 }}>Cargando…</div>;

  const me: string | undefined = snap.me;
  const my = useMemo(() => snap.players.find((p: any) => p.id === me), [snap, me]);

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12 }}>
      <h2>Sala {roomId}</h2>
      <div>Turno: {snap.turn?.playerId}</div>
      <div>Mazo: {snap.deck.remaining} | Descarte: {snap.discardTop ? snap.discardTop.value : 'vacío'}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => cmd('start_round')}>Iniciar</button>
        <button onClick={() => cmd('peek_two', { indexes: [0, 1] })} disabled={!!my?.peekedIndices?.length}>Ver 2</button>
        <button onClick={() => cmd('draw_from_deck')}>Robar mazo</button>
        <button onClick={() => cmd('take_discard')} disabled={!snap.discardTop}>Levantar descarte</button>
        <button onClick={() => cmd('discard_drawn')}>Descartar robada</button>
        <button onClick={() => cmd('call_pedro')}>Cantar Pedro</button>
        <button onClick={() => cmd('end_turn')}>Terminar turno</button>
      </div>
      <h3>Mi mano</h3>
      <div style={{ display: 'flex', gap: 8 }}>
        {my?.hand?.map((c: any, i: number) => (
          <button key={i} onClick={() => cmd('swap_with_hand', { handIndex: i })} disabled={!c}>
            {c && c.revealed ? c.value : '■'}
          </button>
        ))}
      </div>
      <h3>Jugadores</h3>
      <ul>
        {snap.players.map((p: any) => (
          <li key={p.id}>{p.name} • {p.score}</li>
        ))}
      </ul>
    </div>
  );
}
```

---

## app/api/session/route.ts

```ts
import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';

export async function POST() {
  const sid = randomUUID();
  cookies().set('sid', sid, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return new Response(null, { status: 204 });
}
```

## app/api/rooms/route.ts

```ts
import { kv } from '@/lib/store/kv';
import { newRoomState } from '@/lib/game/state';
import { randomUUID } from 'crypto';

export async function POST() {
  const roomId = randomUUID().slice(0, 8);
  const state = newRoomState();
  await kv.set(`room:${roomId}:state`, state, { px: 1000 * 60 * 60 * 2 });
  await kv.set(`room:${roomId}:cursor`, 0);
  return Response.json({ roomId });
}
```

## app/api/rooms/[roomId]/join/route.ts

```ts
import { cookies } from 'next/headers';
import { kv } from '@/lib/store/kv';

export async function POST(_: Request, { params }: { params: { roomId: string } }) {
  const body = await _.json();
  const name = String(body?.name || '').slice(0, 24) || 'Jugador';
  const sid = cookies().get('sid')?.value || '';
  if (!sid) return new Response('no sid', { status: 401 });
  const k = `room:${params.roomId}:state`;
  const state = await kv.get<any>(k);
  if (!state) return new Response('no room', { status: 404 });
  const exists = state.players.find((p: any) => p.id === sid);
  if (!exists) {
    state.players.push({ id: sid, name, score: 0, hand: [null, null, null, null], peekedIndices: [], connected: true });
    await kv.set(k, state, { px: 1000 * 60 * 60 * 2 });
  }
  const snapshot = mask(state, sid);
  return Response.json({ playerId: sid, snapshot });
}

function mask(state: any, me: string) {
  const s = JSON.parse(JSON.stringify(state));
  s.me = me;
  s.players = s.players.map((p: any) => ({
    id: p.id,
    name: p.name,
    score: p.score,
    hand: p.hand.map((c: any) => c ? { value: c.revealed && p.id === me ? c.value : undefined, revealed: c.revealed } : null),
    peekedIndices: p.id === me ? p.peekedIndices : [],
    connected: p.connected
  }));
  return s;
}
```

## app/api/rooms/[roomId]/cmd/route.ts

```ts
import { cookies } from 'next/headers';
import { kv } from '@/lib/store/kv';
import { applyCommand } from '@/lib/game/actions';

export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const sid = cookies().get('sid')?.value || '';
  if (!sid) return new Response('no sid', { status: 401 });
  const body = await req.json();
  const type = body?.type;
  const payload = body?.payload || {};
  const commandId = body?.commandId;
  if (!type || !commandId) return new Response('bad', { status: 400 });

  const room = params.roomId;
  const lockKey = `room:${room}:lock`;
  const got = await kv.setnx(lockKey, sid, { px: 2000 });
  if (!got) return new Response(JSON.stringify({ ok: false, error: 'conflict' }), { status: 409 });

  try {
    const stateKey = `room:${room}:state`;
    const state = await kv.get<any>(stateKey);
    if (!state) return new Response('no room', { status: 404 });
    const dedup = await kv.get(`room:${room}:dedup:${commandId}`);
    if (dedup) return Response.json({ ok: true, version: state.version });
    const { next, events } = applyCommand(state, { actorId: sid, type, payload });
    next.version = (state.version || 0) + 1;
    next.updatedAt = Date.now();
    await kv.set(stateKey, next, { px: 1000 * 60 * 60 * 2 });
    await kv.set(`room:${room}:dedup:${commandId}`, 1, { px: 120000 });
    const cur = await kv.incr(`room:${room}:cursor`);
    await kv.set(`room:${room}:ev:${cur}`, { n: cur, ts: Date.now(), type: 'room_state', data: { version: next.version } }, { px: 3600000 });
    for (const ev of events) {
      const n = await kv.incr(`room:${room}:cursor`);
      await kv.set(`room:${room}:ev:${n}`, { n, ts: Date.now(), type: 'event_log', data: ev }, { px: 3600000 });
    }
    return Response.json({ ok: true, version: next.version });
  } finally {
    await kv.del(lockKey);
  }
}
```

## app/api/ws/route.ts

```ts
export const runtime = 'edge';
import { kv } from '@/lib/store/kv';

function sseHeaders() {
  return new Headers({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get('roomId') || '';
  let since = Number(searchParams.get('since') || '0');
  if (!roomId) return new Response('bad', { status: 400 });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      async function send(event: string, data: any) {
        controller.enqueue(enc.encode(`event: ${event}\n`));
        controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
      }
      const stateKey = `room:${roomId}:state`;
      const cursorKey = `room:${roomId}:cursor`;
      let alive = true;
      req.signal.addEventListener('abort', () => { alive = false; });

      const snap = await kv.get<any>(stateKey);
      if (snap) await send('room_state', { version: snap.version || 0, snapshot: mask(snap, '') });

      while (alive) {
        const cur = Number((await kv.get(cursorKey)) || 0);
        if (cur - since > 500) {
          const s = await kv.get<any>(stateKey);
          if (s) await send('resync_required', { latestVersion: s.version || 0 });
          break;
        }
        if (since < cur) {
          for (let n = since + 1; n <= cur; n++) {
            const ev = await kv.get<any>(`room:${roomId}:ev:${n}`);
            if (ev) await send(ev.type, ev);
          }
          since = cur;
        }
        await new Promise(r => setTimeout(r, 250));
      }
      controller.close();
    }
  });
  return new Response(stream, { headers: sseHeaders() });
}

function mask(state: any, me: string) {
  const s = JSON.parse(JSON.stringify(state));
  s.me = me;
  s.players = s.players.map((p: any) => ({
    id: p.id,
    name: p.name,
    score: p.score,
    hand: p.hand.map((c: any) => c ? { value: c.revealed && p.id === me ? c.value : undefined, revealed: c.revealed } : null),
    peekedIndices: p.id === me ? p.peekedIndices : [],
    connected: p.connected
  }));
  return s;
}
```

---

## lib/store/kv.ts

```ts
import { Redis } from '@upstash/redis';

export const kv = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
});

export async function get<T>(key: string) { return kv.get<T>(key); }
export async function set(key: string, value: any, opts?: { px?: number }) { return kv.set(key, value, opts); }
export async function setnx(key: string, value: any, opts?: { px?: number }) { return kv.set(key, value, { nx: true, px: opts?.px }); }
export async function del(key: string) { return kv.del(key); }
export async function incr(key: string) { return kv.incr(key); }
export { kv as default };
```

## lib/realtime/sse.ts

```ts
export function encodeSSE(event: string, data: any) {
  return `event: ${event}\n` + `data: ${JSON.stringify(data)}\n\n`;
}
```

---

## lib/game/types.ts

```ts
export type Card = { id: string; value: number; revealed: boolean };
export type PlayerState = { id: string; name: string; score: number; hand: (Card | null)[]; peekedIndices: number[]; connected: boolean };
export type RoomState = { version: number; options: { decks: number; include789: boolean; remove10_11_12: boolean }; phase: 'idle'|'playing'|'scoring'; turn: { playerId: string; idx: number } | null; deck: { seed: string; remaining: number; pile: number[] }; discardTop: Card | null; players: PlayerState[]; pedro: { active: boolean; remainingTurns: number }; pendingDraw?: { source: 'deck'|'discard'; card?: Card } | null; createdAt: number; updatedAt: number };
export type Command = { actorId: string; type: string; payload: any };
```

## lib/game/state.ts

```ts
import { randomUUID } from 'crypto';
import { RoomState } from './types';

export function newRoomState(): RoomState {
  return { version: 0, options: { decks: 1, include789: true, remove10_11_12: false }, phase: 'idle', turn: null, deck: { seed: randomUUID(), remaining: 0, pile: [] }, discardTop: null, players: [], pedro: { active: false, remainingTurns: 0 }, createdAt: Date.now(), updatedAt: Date.now() };
}
```

## lib/game/deck.ts

```ts
import { randomUUID } from 'crypto';

export function buildValues(include789: boolean, remove10_11_12: boolean) {
  const base: number[] = [];
  const vals = [1,2,3,4,5,6,7,8,9,10,11,12];
  for (const v of vals) {
    if (remove10_11_12 && (v === 10 || v === 11 || v === 12)) continue;
    if (!include789 && (v === 7 || v === 8 || v === 9)) continue;
    base.push(v);
  }
  return base;
}

export function newShuffledDeck(options: { decks: number; include789: boolean; remove10_11_12: boolean }) {
  const vals = buildValues(options.include789, options.remove10_11_12);
  const pile: number[] = [];
  for (let d = 0; d < options.decks; d++) for (let r = 0; r < 4; r++) for (const v of vals) pile.push(v);
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return { seed: randomUUID(), remaining: pile.length, pile };
}
```

## lib/game/rules.ts

```ts
import { Card, RoomState } from './types';

export function canPeekTwo(state: RoomState, pid: string) {
  const p = state.players.find(x => x.id === pid);
  return !!p && p.peekedIndices.length === 0;
}

export function revealIndices(state: RoomState, pid: string, idxs: number[]) {
  const p = state.players.find(x => x.id === pid)!;
  for (const i of idxs) if (p.hand[i]) p.hand[i]!.revealed = true;
}

export function deal(state: RoomState) {
  state.players.forEach(p => p.hand = [drawCard(state), drawCard(state), drawCard(state), drawCard(state)]);
}

export function drawCard(state: RoomState) {
  const v = state.deck.pile.pop();
  state.deck.remaining = state.deck.pile.length;
  if (v == null) return null;
  return { id: `${Date.now()}-${Math.random()}`, value: v, revealed: false } as Card;
}

export function nextTurn(state: RoomState) {
  const n = state.players.length;
  const cur = state.turn ? state.turn.idx : -1;
  const idx = (cur + 1) % n;
  state.turn = { playerId: state.players[idx].id, idx };
}

export function scoreRound(state: RoomState) {
  const sums = state.players.map(p => p.hand.reduce((a, c) => a + (c ? c.value : 0), 0));
  let cantor = -1;
  let min = Infinity;
  for (let i = 0; i < state.players.length; i++) if (sums[i] < min) { min = sums[i]; }
  const idxCantor = state.players.findIndex(p => p.id === state.turn?.playerId);
  cantor = idxCantor;
  const cantorSum = sums[cantor];
  const strictlyMin = sums.every((s, i) => i === cantor || cantorSum < s);
  for (let i = 0; i < state.players.length; i++) state.players[i].score += sums[i] + (i === cantor && !strictlyMin ? 10 : 0);
}
```

## lib/game/actions.ts

```ts
import { newShuffledDeck } from './deck';
import { drawCard, canPeekTwo, revealIndices, nextTurn, scoreRound } from './rules';
import { Command, RoomState } from './types';

export function applyCommand(state: RoomState, cmd: Command): { next: RoomState; events: any[] } {
  const s: RoomState = JSON.parse(JSON.stringify(state));
  const ev: any[] = [];
  const pid = cmd.actorId;

  if (cmd.type === 'start_round') {
    s.deck = newShuffledDeck(s.options);
    s.discardTop = null;
    s.players.forEach(p => { p.hand = [null, null, null, null]; p.peekedIndices = []; });
    deal(s);
    s.phase = 'playing';
    s.turn = { playerId: s.players[0].id, idx: 0 };
    return { next: s, events: ev };
  }

  if (cmd.type === 'peek_two') {
    if (!canPeekTwo(s, pid)) return { next: state, events: [] };
    const idxs: number[] = cmd.payload.indexes || [];
    revealIndices(s, pid, idxs.slice(0, 2));
    const p = s.players.find(x => x.id === pid)!;
    p.peekedIndices = idxs.slice(0, 2);
    return { next: s, events: ev };
  }

  if (cmd.type === 'draw_from_deck') {
    if (s.turn?.playerId !== pid) return { next: state, events: [] };
    const c = drawCard(s);
    s.pendingDraw = { source: 'deck', card: c || undefined };
    return { next: s, events: ev };
  }

  if (cmd.type === 'take_discard') {
    if (s.turn?.playerId !== pid) return { next: state, events: [] };
    if (!s.discardTop) return { next: state, events: [] };
    s.pendingDraw = { source: 'discard', card: s.discardTop };
    s.discardTop = null;
    return { next: s, events: ev };
  }

  if (cmd.type === 'swap_with_hand') {
    if (!s.pendingDraw?.card) return { next: state, events: [] };
    const p = s.players.find(x => x.id === pid)!;
    const i = Number(cmd.payload.handIndex);
    const tmp = p.hand[i];
    p.hand[i] = s.pendingDraw.card;
    if (tmp) s.discardTop = tmp;
    s.pendingDraw = null;
    return { next: s, events: ev };
  }

  if (cmd.type === 'discard_drawn') {
    if (!s.pendingDraw?.card) return { next: state, events: [] };
    const fromDeck = s.pendingDraw.source === 'deck';
    const c = s.pendingDraw.card;
    s.discardTop = c || null;
    s.pendingDraw = null;
    if (fromDeck && c) {
      if (c.value === 7) ev.push({ kind: 'special_ready', type: 7 });
      if (c.value === 8) ev.push({ kind: 'special_ready', type: 8 });
      if (c.value === 9) ev.push({ kind: 'special_ready', type: 9 });
    }
    return { next: s, events: ev };
  }

  if (cmd.type === 'call_pedro') {
    if (s.pedro.active) return { next: state, events: [] };
    const idx = s.turn?.idx || 0;
    s.pedro = { active: true, remainingTurns: s.players.length - 1 - (idx % s.players.length) };
    return { next: s, events: [{ kind: 'pedro' }] };
  }

  if (cmd.type === 'end_turn') {
    if (!s.turn || s.turn.playerId !== pid) return { next: state, events: [] };
    if (s.pedro.active) {
      if (s.pedro.remainingTurns <= 0) {
        scoreRound(s);
        s.phase = 'scoring';
        s.pedro.active = false;
        return { next: s, events: [{ kind: 'round_scored' }] };
      }
      s.pedro.remainingTurns -= 1;
    }
    nextTurn(s);
    return { next: s, events: ev };
  }

  return { next: state, events: [] };
}

function deal(s: RoomState) {
  s.players.forEach(p => p.hand = [draw(s), draw(s), draw(s), draw(s)] as any);
  function draw(state: RoomState) {
    const v = state.deck.pile.pop();
    state.deck.remaining = state.deck.pile.length;
    if (v == null) return null;
    return { id: `${Date.now()}-${Math.random()}`, value: v, revealed: false };
  }
}
```

---

## README.md

```md
# Pedro – Next.js + SSE + Vercel KV

## Requisitos
- Next 14
- Vercel KV (Upstash)

## Variables
- KV_REST_API_URL
- KV_REST_API_TOKEN
- SESSION_SECRET

## Correr
```

pnpm i pnpm dev

```

## Deploy
- Crear proyecto en Vercel
- Activar Vercel KV
- Setear variables
- Deploy
```

```
```


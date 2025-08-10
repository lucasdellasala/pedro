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

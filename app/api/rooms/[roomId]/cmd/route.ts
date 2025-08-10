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

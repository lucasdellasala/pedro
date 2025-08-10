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

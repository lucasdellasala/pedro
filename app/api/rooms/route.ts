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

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

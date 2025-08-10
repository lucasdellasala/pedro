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

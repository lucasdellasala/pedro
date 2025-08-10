import { randomUUID } from 'crypto';
import { RoomState } from './types';

export function newRoomState(): RoomState {
  return { version: 0, options: { decks: 1, include789: true, remove10_11_12: false }, phase: 'idle', turn: null, deck: { seed: randomUUID(), remaining: 0, pile: [] }, discardTop: null, players: [], pedro: { active: false, remainingTurns: 0 }, createdAt: Date.now(), updatedAt: Date.now() };
}

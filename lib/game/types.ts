export type Card = { id: string; value: number; revealed: boolean };
export type PlayerState = { id: string; name: string; score: number; hand: (Card | null)[]; peekedIndices: number[]; connected: boolean };
export type RoomState = { version: number; options: { decks: number; include789: boolean; remove10_11_12: boolean }; phase: 'idle'|'playing'|'scoring'; turn: { playerId: string; idx: number } | null; deck: { seed: string; remaining: number; pile: number[] }; discardTop: Card | null; players: PlayerState[]; pedro: { active: boolean; remainingTurns: number }; pendingDraw?: { source: 'deck'|'discard'; card?: Card } | null; createdAt: number; updatedAt: number };
export type Command = { actorId: string; type: string; payload: any };

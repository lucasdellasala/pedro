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

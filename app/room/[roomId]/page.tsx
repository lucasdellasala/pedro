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

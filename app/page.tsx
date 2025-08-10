'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Page() {
  const [roomId, setRoomId] = useState('');
  const [name, setName] = useState('');
  const router = useRouter();

  async function createRoom() {
    const r = await fetch('/api/rooms', { method: 'POST' });
    const j = await r.json();
    const id = j.roomId;
    await fetch(`/api/rooms/${id}/join`, { method: 'POST', body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' } });
    router.push(`/room/${id}`);
  }

  async function joinRoom() {
    const id = roomId.trim();
    await fetch(`/api/rooms/${id}/join`, { method: 'POST', body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' } });
    router.push(`/room/${id}`);
  }

  return (
    <div style={{ maxWidth: 560, margin: '48px auto', padding: 16 }}>
      <h1>Pedro</h1>
      <div style={{ display: 'grid', gap: 12 }}>
        <input placeholder="Tu nombre" value={name} onChange={e => setName(e.target.value)} />
        <button onClick={createRoom} disabled={!name}>Crear sala</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <input placeholder="roomId" value={roomId} onChange={e => setRoomId(e.target.value)} />
          <button onClick={joinRoom} disabled={!name || !roomId}>Unirse</button>
        </div>
      </div>
    </div>
  );
}

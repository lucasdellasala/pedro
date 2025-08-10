import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';

export async function POST() {
  const sid = randomUUID();
  cookies().set('sid', sid, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return new Response(null, { status: 204 });
}

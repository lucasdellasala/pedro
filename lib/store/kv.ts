import { Redis } from '@upstash/redis';

export const kv = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
});

export async function get<T>(key: string) { return kv.get<T>(key); }
export async function set(key: string, value: any, opts?: { px?: number }) { return kv.set(key, value, opts); }
export async function setnx(key: string, value: any, opts?: { px?: number }) { return kv.set(key, value, { nx: true, px: opts?.px }); }
export async function del(key: string) { return kv.del(key); }
export async function incr(key: string) { return kv.incr(key); }
export { kv as default };

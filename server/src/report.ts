import { json, readJson } from './http.js';

export const REPORT_REASONS = ['inaccurate', 'harmful', 'other'] as const;
type Reason = (typeof REPORT_REASONS)[number];

const MAX_REPLY_CHARS = 20_000;
const MAX_NOTE_CHARS = 1_000;
const KEEP_SECONDS = 90 * 24 * 60 * 60;

/** POST /api/report { reply, reason, note? }: stores one report of a coach reply for review, deleted after 90 days. */
export async function report(request: Request, env: Env): Promise<Response> {
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const { success } = await env.REPORT_LIMITER.limit({ key: ip });
  if (!success) return json({ error: 'Too many reports. Try again in a minute.' }, 429);

  const body = await readJson(request);
  if ('error' in body) return body.error;
  const { reply, reason, note } = (body.data ?? {}) as { reply?: unknown; reason?: unknown; note?: unknown };
  if (typeof reply !== 'string' || !reply.trim() || reply.length > MAX_REPLY_CHARS) return json({ error: 'Invalid reply' }, 400);
  if (typeof reason !== 'string' || !REPORT_REASONS.includes(reason as Reason)) return json({ error: 'Invalid reason' }, 400);
  if (note !== undefined && (typeof note !== 'string' || note.length > MAX_NOTE_CHARS)) return json({ error: 'Invalid note' }, 400);

  const at = new Date().toISOString();
  const key = `report:${at}:${crypto.randomUUID()}`;
  await env.REPORTS.put(key, JSON.stringify({ at, reason, reply, note, model: env.AI_LARGE_MODEL }), { expirationTtl: KEEP_SECONDS });
  return json({ ok: true });
}

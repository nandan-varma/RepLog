export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function html(markup: string): Response {
  return new Response(markup, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

export const MAX_BODY_BYTES = 256 * 1024;

/**
 * The parsed body, or the error response to send: 413 when over the cap, 400 when not JSON.
 * The cap is enforced while streaming, so an oversized upload is aborted instead of buffered.
 */
export async function readJson(request: Request): Promise<{ data: unknown } | { error: Response }> {
  const tooLarge = () => ({ error: json({ error: 'This conversation is too long to send. Start a new chat.' }, 413) });
  const declared = Number(request.headers.get('content-length'));
  if (declared > MAX_BODY_BYTES) return tooLarge();
  if (!request.body) return { error: json({ error: 'Invalid JSON' }, 400) };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return tooLarge();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  try {
    return { data: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { error: json({ error: 'Invalid JSON' }, 400) };
  }
}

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

const MAX_BODY_BYTES = 512 * 1024;

/** The parsed body, or the error response to send: 413 when oversized, 400 when not JSON. */
export async function readJson(request: Request): Promise<{ data: unknown } | { error: Response }> {
  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) return { error: json({ error: 'Payload too large' }, 413) };
  try {
    return { data: JSON.parse(body) };
  } catch {
    return { error: json({ error: 'Invalid JSON' }, 400) };
  }
}

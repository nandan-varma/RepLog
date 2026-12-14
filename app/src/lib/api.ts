import { textReplySchema } from 'replog-shared';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function post(path: string, body: object) {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is not set');
  const res = await fetch(`${API_URL}/api/ai/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  return textReplySchema.parse(await res.json()).text;
}

export const askFormTip = (exerciseName: string) => post('tip', { exerciseName, kind: 'form' });

export const askCoach = (message: string, context: string) => post('coach', { message, context });
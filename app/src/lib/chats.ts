import type { UIMessage } from 'ai';
import { eq, like } from 'drizzle-orm';

import { db } from '@/db';
import { kv } from '@/db/schema';

/** One coach conversation, stored as its own kv row (`chat:<id>`). */
export interface Chat {
  id: string;
  title: string;
  updatedAt: number;
  messages: UIMessage[];
}

const key = (id: string) => `chat:${id}`;
const MAX_MESSAGES = 80;

export const newChatId = () => Date.now().toString(36);

/** Newest first. */
/** A damaged chat row is skipped (and logged) rather than taking the whole Coach tab down. */
function parseChat(row: { key: string; value: string }): Chat | null {
  try {
    return JSON.parse(row.value) as Chat;
  } catch (e) {
    console.warn(`Skipping unreadable chat ${row.key}`, e);
    return null;
  }
}

export async function listChats(): Promise<Chat[]> {
  const rows = await db.select().from(kv).where(like(kv.key, 'chat:%'));
  return rows
    .map(parseChat)
    .filter((c): c is Chat => c !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getChat(id: string): Promise<Chat | null> {
  const [row] = await db.select().from(kv).where(eq(kv.key, key(id)));
  return row ? parseChat(row) : null;
}

const titleOf = (messages: UIMessage[]) => {
  const first = messages.find((m) => m.role === 'user')?.parts.find((p) => p.type === 'text');
  return first?.type === 'text' ? first.text.trim().slice(0, 80) : 'New chat';
};

export async function saveChat(id: string, messages: UIMessage[]) {
  if (!messages.length) return;
  const chat: Chat = { id, title: titleOf(messages), updatedAt: Date.now(), messages: messages.slice(-MAX_MESSAGES) };
  const value = JSON.stringify(chat);
  await db.insert(kv).values({ key: key(id), value }).onConflictDoUpdate({ target: kv.key, set: { value } });
}

export async function deleteChat(id: string) {
  await db.delete(kv).where(eq(kv.key, key(id)));
}
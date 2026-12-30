import { DurableObject } from 'cloudflare:workers';

/** Global per-UTC-day counter for coach model calls, stored in SQLite. Hibernates whenever idle. */
export class ChatBudget extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS chat_budget (
        day TEXT PRIMARY KEY,
        count INTEGER NOT NULL
      )
    `);
  }

  /** Atomically claim one model call for `day`, returning false once `limit` calls have been used. */
  take(day: string, limit: number): Promise<boolean> {
    this.ctx.storage.sql.exec('DELETE FROM chat_budget WHERE day < ?', day);
    const row = this.ctx.storage.sql
      .exec<{ count: number }>(
        `INSERT INTO chat_budget (day, count) VALUES (?, 1)
         ON CONFLICT(day) DO UPDATE SET count = count + 1
         RETURNING count`,
        day,
      )
      .one();
    return Promise.resolve(row.count <= limit);
  }
}

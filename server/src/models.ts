import { createAI } from 'agents/models/ai-sdk';

/** Workers AI through the AI binding: no provider key, billed to the Cloudflare account. Model id lives in wrangler.jsonc. */
export const largeModel = (env: Env) => createAI({ binding: env.AI })(env.AI_LARGE_MODEL);

import { createOpenAI } from '@ai-sdk/openai';

export const largeModel = (env: Env) => createOpenAI({ apiKey: env.OPENAI_API_KEY })(env.AI_LARGE_MODEL);

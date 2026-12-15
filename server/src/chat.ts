import { convertToModelMessages, type FlexibleSchema, isStepCount, streamText, tool, type ToolSet, type UIMessage } from 'ai';
import { AGENT_INSTRUCTIONS, agentTools, chatRequestSchema } from 'replog-shared';

import { json, readJson } from './http.js';
import { largeModel } from './models.js';

// Definitions only: the app executes every tool on-device and sends the results back.
const tools = Object.fromEntries(
  Object.entries(agentTools).map(([name, t]) => [name, tool({ description: t.description, inputSchema: t.inputSchema as FlexibleSchema<unknown> })]),
) as ToolSet;

export async function chat(request: Request, env: Env): Promise<Response> {
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const { success } = await env.CHAT_LIMITER.limit({ key: ip });
  if (!success) return json({ error: 'Too many requests' }, 429);

  const body = await readJson(request);
  if ('error' in body) return body.error;
  const parsed = chatRequestSchema.safeParse(body.data);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  const { messages, context } = parsed.data;
  const result = streamText({
    model: largeModel(env),
    system: `${AGENT_INSTRUCTIONS}\n\n${context}`,
    messages: await convertToModelMessages(messages as UIMessage[], { tools }),
    tools,
    stopWhen: isStepCount(8),
  });
  return result.toUIMessageStreamResponse();
}

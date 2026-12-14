import { convertToModelMessages, type FlexibleSchema, isStepCount, streamText, tool, type ToolSet, type UIMessage } from 'ai';
import { AGENT_INSTRUCTIONS, agentTools, chatRequestSchema } from 'replog-shared';

import { readJson } from '../src/http.js';
import { largeModel } from '../src/models.js';

// Definitions only: the app executes every tool on-device and sends the results back.
const tools = Object.fromEntries(
  Object.entries(agentTools).map(([name, t]) => [name, tool({ description: t.description, inputSchema: t.inputSchema as FlexibleSchema<unknown> })]),
) as ToolSet;

export async function POST(request: Request): Promise<Response> {
  const { messages, context } = chatRequestSchema.parse(await readJson(request));
  const result = streamText({
    model: largeModel(),
    system: `${AGENT_INSTRUCTIONS}\n\n${context}`,
    messages: await convertToModelMessages(messages as UIMessage[], { tools }),
    tools,
    stopWhen: isStepCount(8),
  });
  return result.toUIMessageStreamResponse();
}
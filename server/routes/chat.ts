import { Hono } from 'hono'
import { type ChatMessage, runAgent } from '../lib/agent'
import { env } from '../lib/env'

export const chatRoutes = new Hono()

chatRoutes.post('/', async (c) => {
	if (!env.anthropicApiKey) {
		return c.json(
			{ error: 'ANTHROPIC_API_KEY is not set in .env — the chat agent is disabled.' },
			503,
		)
	}
	const { messages } = await c.req.json<{ messages: ChatMessage[] }>()
	if (!Array.isArray(messages) || messages.length === 0) {
		return c.json({ error: 'Missing messages' }, 400)
	}
	const { result } = runAgent(messages)
	// Plain text stream of the assistant's response (tool execution happens server-side).
	return result.toTextStreamResponse()
})

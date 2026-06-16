import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { useChatStore } from '@/stores/chat-store'

/** Drives a chat turn: POST /api/chat, stream text deltas, refresh data on completion. */
export function useChatStream() {
	const qc = useQueryClient()
	const { messages, addMessage, appendToLast, setStreaming, isStreaming } = useChatStore()

	const send = useCallback(
		async (text: string) => {
			if (isStreaming || !text.trim()) return
			const history = [...messages, { role: 'user' as const, content: text }]
			addMessage({ role: 'user', content: text })
			addMessage({ role: 'assistant', content: '' })
			setStreaming(true)
			try {
				const res = await fetch('/api/chat', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ messages: history }),
				})
				if (!res.ok || !res.body) {
					const err = await res.json().catch(() => ({}))
					throw new Error((err as { error?: string }).error ?? `Chat failed (${res.status})`)
				}
				const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
				while (true) {
					const { value, done } = await reader.read()
					if (done) break
					if (value) appendToLast(value)
				}
				// Tools may have mutated the graph — refresh everything data-bound.
				for (const key of ['view', 'entity', 'validation', 'datasets', 'select']) {
					qc.invalidateQueries({ queryKey: [key] })
				}
			} catch (err) {
				const message = err instanceof Error ? err.message : 'Chat failed'
				appendToLast(`\n\n⚠ ${message}`)
				toast.error(message)
			} finally {
				setStreaming(false)
			}
		},
		[messages, isStreaming, addMessage, appendToLast, setStreaming, qc],
	)

	return { send, isStreaming }
}

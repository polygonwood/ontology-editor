import { Loader2, Send, Sparkles } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useHealth } from '@/lib/api/hooks'
import { useChatStore } from '@/stores/chat-store'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useChatStream } from './useChatStream'

export function ChatPanel() {
	const messages = useChatStore((s) => s.messages)
	const { send, isStreaming } = useChatStream()
	const health = useHealth()
	const [draft, setDraft] = useState('')
	const endRef = useRef<HTMLDivElement>(null)

	// biome-ignore lint/correctness/useExhaustiveDependencies: scroll on new content
	useEffect(() => {
		endRef.current?.scrollIntoView({ behavior: 'smooth' })
	}, [messages])

	const onSubmit = (e: FormEvent) => {
		e.preventDefault()
		const text = draft
		setDraft('')
		void send(text)
	}

	const disabled = health.data && !health.data.chat.configured

	return (
		<div className="flex h-full flex-col gap-2">
			<div className="flex items-center gap-1.5 text-sm text-[var(--color-muted)]">
				<Sparkles className="size-4 text-[var(--color-accent)]" /> Ontology agent
			</div>
			{disabled && (
				<p className="rounded-md bg-[var(--color-warning)]/15 px-2 py-1 text-xs text-[var(--color-warning)]">
					Set ANTHROPIC_API_KEY in .env to enable the chat agent.
				</p>
			)}
			<div className="flex-1 space-y-2 overflow-y-auto">
				{messages.length === 0 && (
					<p className="text-xs text-[var(--color-muted)]">
						Ask me to explore or edit the ontology — e.g. "list all classes", or "add a Company
						called Acme with label Acme Corp".
					</p>
				)}
				{messages.map((m, i) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: chat log is append-only with stable order
						key={`${m.role}-${i}`}
						className={`rounded-md px-2 py-1.5 text-sm ${
							m.role === 'user'
								? 'bg-[var(--color-surface-2)]'
								: 'border border-[var(--color-border)]'
						}`}
					>
						<div className="mb-0.5 text-[10px] uppercase tracking-wide text-[var(--color-muted)]">
							{m.role}
						</div>
						<div className="whitespace-pre-wrap break-words">
							{m.content || (isStreaming && i === messages.length - 1 ? '…' : '')}
						</div>
					</div>
				))}
				<div ref={endRef} />
			</div>
			<form onSubmit={onSubmit} className="flex gap-1">
				<Input
					placeholder="Message the ontology agent…"
					value={draft}
					disabled={isStreaming || disabled}
					onChange={(e) => setDraft(e.target.value)}
				/>
				<Button type="submit" size="icon" disabled={isStreaming || disabled || !draft.trim()}>
					{isStreaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
				</Button>
			</form>
		</div>
	)
}

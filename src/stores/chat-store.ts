import { create } from 'zustand'

export interface ChatMessage {
	role: 'user' | 'assistant'
	content: string
}

interface ChatState {
	messages: ChatMessage[]
	isStreaming: boolean
	addMessage: (m: ChatMessage) => void
	appendToLast: (delta: string) => void
	setStreaming: (v: boolean) => void
	reset: () => void
}

export const useChatStore = create<ChatState>((set) => ({
	messages: [],
	isStreaming: false,
	addMessage: (m) => set((s) => ({ messages: [...s.messages, m] })),
	appendToLast: (delta) =>
		set((s) => {
			const messages = s.messages.slice()
			const last = messages[messages.length - 1]
			if (last) messages[messages.length - 1] = { ...last, content: last.content + delta }
			return { messages }
		}),
	setStreaming: (isStreaming) => set({ isStreaming }),
	reset: () => set({ messages: [] }),
}))

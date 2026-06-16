import { QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Toaster } from 'sonner'
import { makeQueryClient } from './lib/query-client'

export function Providers({ children }: { children: ReactNode }) {
	const [queryClient] = useState(makeQueryClient)
	return (
		<QueryClientProvider client={queryClient}>
			{children}
			<Toaster theme="dark" position="bottom-right" richColors closeButton />
		</QueryClientProvider>
	)
}

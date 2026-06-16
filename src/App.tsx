import { MessageSquare, Network, Settings, SquarePen } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ChatPanel } from './components/chat/ChatPanel'
import { EntityPanel } from './components/editor/EntityPanel'
import { GraphCanvas } from './components/graph/GraphCanvas'
import { UploadPanel } from './components/ingest/UploadPanel'
import { SettingsDialog } from './components/settings/SettingsDialog'
import { ViewBuilder } from './components/views/ViewBuilder'
import { cn } from './lib/utils'

type RightTab = 'editor' | 'chat'

/**
 * App shell:
 *  - left: ingest + view builder
 *  - center: graph canvas (Cytoscape)
 *  - right: entity editor / chat (tabbed)
 */
export function App() {
	const [tab, setTab] = useState<RightTab>('editor')
	const [settingsOpen, setSettingsOpen] = useState(false)
	return (
		<div className="flex h-full flex-col overflow-hidden">
			<header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
				<Network className="size-5 text-[var(--color-primary)]" />
				<span className="font-semibold">Ontology Web</span>
				<span className="text-xs text-[var(--color-muted)]">visualize &amp; edit RDF + SHACL</span>
				<button
					type="button"
					onClick={() => setSettingsOpen(true)}
					title="Fuseki connection settings"
					className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)]"
				>
					<Settings className="size-4" /> Settings
				</button>
			</header>
			{settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
			<main className="grid min-h-0 flex-1 grid-cols-[300px_1fr_440px] overflow-hidden">
				<aside className="flex min-w-0 flex-col gap-3 overflow-y-auto overflow-x-hidden border-r p-3">
					<UploadPanel />
					<ViewBuilder />
				</aside>
				<section className="min-h-0 min-w-0 bg-[var(--color-surface)]">
					<GraphCanvas />
				</section>
				<aside className="flex min-h-0 min-w-0 flex-col border-l">
					<div className="flex shrink-0 border-b">
						<TabButton
							active={tab === 'editor'}
							onClick={() => setTab('editor')}
							icon={<SquarePen className="size-4" />}
						>
							Editor
						</TabButton>
						<TabButton
							active={tab === 'chat'}
							onClick={() => setTab('chat')}
							icon={<MessageSquare className="size-4" />}
						>
							Chat
						</TabButton>
					</div>
					<div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">
						{tab === 'editor' ? <EntityPanel /> : <ChatPanel />}
					</div>
				</aside>
			</main>
		</div>
	)
}

function TabButton({
	active,
	onClick,
	icon,
	children,
}: {
	active: boolean
	onClick: () => void
	icon: ReactNode
	children: ReactNode
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				'flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-sm transition-colors',
				active
					? 'border-b-2 border-[var(--color-primary)] text-[var(--color-fg)]'
					: 'text-[var(--color-muted)] hover:bg-[var(--color-surface-2)]',
			)}
		>
			{icon}
			{children}
		</button>
	)
}

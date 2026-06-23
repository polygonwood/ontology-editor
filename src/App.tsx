import { Database, MessageSquare, Network, Settings, SquarePen, Terminal } from 'lucide-react'
import { useState } from 'react'
import { ChatPanel } from './components/chat/ChatPanel'
import { EntityPanel } from './components/editor/EntityPanel'
import { NewEntityButton } from './components/editor/NewEntityDialog'
import { GraphCanvas } from './components/graph/GraphCanvas'
import { UploadPanel } from './components/ingest/UploadPanel'
import { CollapsiblePanel } from './components/layout/CollapsiblePanel'
import { QueryPanel } from './components/query/QueryPanel'
import { SettingsDialog } from './components/settings/SettingsDialog'
import { ViewBuilder } from './components/views/ViewBuilder'
import { useHealth } from './lib/api/hooks'

/**
 * App shell:
 *  - left: ingest + view builder
 *  - center: graph canvas (Cytoscape)
 *  - right: Editor and Chat as side-by-side collapsible panels
 */
export function App() {
	const [settingsOpen, setSettingsOpen] = useState(false)
	const [editorCollapsed, setEditorCollapsed] = useState(false)
	const [chatCollapsed, setChatCollapsed] = useState(true)
	const [queryCollapsed, setQueryCollapsed] = useState(true)
	const health = useHealth()
	const f = health.data?.fuseki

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
					className="ml-auto flex items-center gap-1.5 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)]"
				>
					<span
						className={`size-1.5 rounded-full ${
							f?.configured ? 'bg-[var(--color-success)]' : 'bg-[var(--color-warning)]'
						}`}
					/>
					<Database className="size-3.5" />
					{f ? (
						<span className="font-mono">
							{f.url.replace(/^https?:\/\//, '')}/{f.dataset}
							{f.graph ? ` · ${f.graph.replace(/^.*[#/]/, '')}` : ''}
						</span>
					) : (
						<span>not connected</span>
					)}
				</button>
				<button
					type="button"
					onClick={() => setSettingsOpen(true)}
					title="Settings"
					className="rounded-md p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)]"
				>
					<Settings className="size-4" />
				</button>
			</header>
			{settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}

			<main className="flex min-h-0 flex-1 overflow-hidden">
				<aside className="flex w-[300px] shrink-0 flex-col gap-3 overflow-y-auto overflow-x-hidden border-r p-3">
					<UploadPanel />
					<NewEntityButton />
					<ViewBuilder />
				</aside>
				<section className="min-h-0 min-w-0 flex-1 bg-[var(--color-surface)]">
					<GraphCanvas />
				</section>
				<CollapsiblePanel
					title="Editor"
					icon={<SquarePen className="size-4" />}
					collapsed={editorCollapsed}
					onToggle={() => setEditorCollapsed((v) => !v)}
				>
					<EntityPanel />
				</CollapsiblePanel>
				<CollapsiblePanel
					title="Query"
					icon={<Terminal className="size-4" />}
					collapsed={queryCollapsed}
					onToggle={() => setQueryCollapsed((v) => !v)}
					width="w-[420px]"
				>
					<QueryPanel />
				</CollapsiblePanel>
				<CollapsiblePanel
					title="Chat"
					icon={<MessageSquare className="size-4" />}
					collapsed={chatCollapsed}
					onToggle={() => setChatCollapsed((v) => !v)}
					width="w-[360px]"
				>
					<ChatPanel />
				</CollapsiblePanel>
			</main>
		</div>
	)
}

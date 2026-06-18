import { Loader2, Play, Save, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api/client'
import { shorten } from '@/lib/rdf/prefixes'
import { buildViewConstruct } from '@/lib/sparql/builders'
import { useQueryStore } from '@/stores/query-store'
import { useViewStore } from '@/stores/view-store'
import type { SparqlSelectResult } from '@/types/ontology'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'

type Result =
	| { kind: 'select'; data: SparqlSelectResult }
	| { kind: 'construct'; ntriples: string }
	| null

const isSelect = (q: string) => /^\s*(SELECT|ASK)\b/i.test(q)

export function QueryPanel() {
	const { draft, setDraft, saved, save, load, remove } = useQueryStore()
	const view = useViewStore((s) => s.view)
	const [running, setRunning] = useState(false)
	const [result, setResult] = useState<Result>(null)
	const [error, setError] = useState<string | null>(null)
	const [saveName, setSaveName] = useState('')

	const run = async () => {
		if (!draft.trim()) return
		setRunning(true)
		setError(null)
		try {
			if (isSelect(draft)) {
				setResult({ kind: 'select', data: await api.select(draft) })
			} else {
				const { ntriples } = await api.construct(draft)
				setResult({ kind: 'construct', ntriples })
			}
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Query failed')
			setResult(null)
		} finally {
			setRunning(false)
		}
	}

	return (
		<div className="flex h-full flex-col gap-2">
			<div className="flex items-center gap-1">
				<Button size="sm" onClick={run} disabled={running || !draft.trim()}>
					{running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
					Run
				</Button>
				<Button
					size="sm"
					variant="outline"
					title="Generate a CONSTRUCT from the current filtered view"
					onClick={() => setDraft(buildViewConstruct(view))}
				>
					<Wand2 className="size-4" /> From view
				</Button>
			</div>

			<Textarea
				className="min-h-32 font-mono text-[11px]"
				placeholder="SELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 100"
				value={draft}
				onChange={(e) => setDraft(e.target.value)}
				spellCheck={false}
			/>

			<div className="flex gap-1">
				<Input
					placeholder="Save query as…"
					value={saveName}
					onChange={(e) => setSaveName(e.target.value)}
				/>
				<Button
					size="icon"
					variant="outline"
					title="Save query"
					disabled={!saveName.trim() || !draft.trim()}
					onClick={() => {
						save(saveName.trim())
						setSaveName('')
					}}
				>
					<Save className="size-4" />
				</Button>
			</div>

			{saved.length > 0 && (
				<div className="flex flex-wrap gap-1">
					{saved.map((q) => (
						<span
							key={q.id}
							className="flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px]"
						>
							<button
								type="button"
								className="hover:text-[var(--color-primary)]"
								onClick={() => load(q.id)}
							>
								{q.name}
							</button>
							<button
								type="button"
								className="text-[var(--color-muted)] hover:text-[var(--color-danger)]"
								onClick={() => remove(q.id)}
							>
								✕
							</button>
						</span>
					))}
				</div>
			)}

			{error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}

			<div className="min-h-0 flex-1 overflow-auto rounded-md border border-[var(--color-border)]">
				{result?.kind === 'select' && <ResultsTable data={result.data} />}
				{result?.kind === 'construct' && <ConstructPreview ntriples={result.ntriples} />}
				{!result && !error && (
					<p className="p-2 text-xs text-[var(--color-muted)]">
						Run a SELECT/ASK for a table, or CONSTRUCT/DESCRIBE for triples. "From view" fills in
						the query behind the current filters.
					</p>
				)}
			</div>
		</div>
	)
}

function ResultsTable({ data }: { data: SparqlSelectResult }) {
	const vars = data.head.vars
	const rows = data.results.bindings
	return (
		<table className="w-full text-left text-[11px]">
			<thead className="sticky top-0 bg-[var(--color-surface-2)]">
				<tr>
					{vars.map((v) => (
						<th key={v} className="px-2 py-1 font-medium">
							{v}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{rows.slice(0, 500).map((b, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: result rows render in a stable order
					<tr key={i} className="border-t border-[var(--color-border)] align-top">
						{vars.map((v) => (
							<td key={v} className="px-2 py-1" title={b[v]?.value}>
								{b[v] ? (b[v].type === 'uri' ? shorten(b[v].value) : b[v].value) : ''}
							</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	)
}

function ConstructPreview({ ntriples }: { ntriples: string }) {
	const lines = ntriples.trim() ? ntriples.trim().split('\n') : []
	return (
		<div className="p-2">
			<p className="mb-1 text-xs text-[var(--color-muted)]">{lines.length} triples</p>
			<pre className="whitespace-pre-wrap break-all font-mono text-[10px] text-[var(--color-fg)]">
				{lines.slice(0, 200).join('\n')}
				{lines.length > 200 ? '\n…' : ''}
			</pre>
		</div>
	)
}

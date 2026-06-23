import { RotateCcw, Save } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useDatasets, useHealth, useProfile, useSelect, useSetGraph } from '@/lib/api/hooks'
import { shorten } from '@/lib/rdf/prefixes'
import { QUERY_CLASSES, QUERY_NAMESPACES, QUERY_PREDICATES } from '@/lib/sparql/builders'
import { isAboxView, useModeStore } from '@/stores/mode-store'
import { useSelectionStore } from '@/stores/selection-store'
import { type LayoutName, useViewStore } from '@/stores/view-store'
import type { OntologyView, SparqlSelectResult } from '@/types/ontology'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const LAYOUTS: LayoutName[] = ['fcose', 'dagre', 'elk', 'breadthfirst', 'concentric', 'grid']

function values(res: SparqlSelectResult | undefined, varName: string): string[] {
	return (
		res?.results.bindings.map((b) => b[varName]?.value).filter((v): v is string => Boolean(v)) ?? []
	)
}

function ChipToggle({
	label,
	active,
	onToggle,
	title,
}: {
	label: string
	active: boolean
	onToggle: () => void
	title?: string
}) {
	return (
		<button
			type="button"
			title={title}
			onClick={onToggle}
			className={`max-w-full truncate rounded-full border px-2 py-0.5 text-xs transition-colors ${
				active
					? 'border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
					: 'border-[var(--color-border)] text-[var(--color-muted)] hover:bg-[var(--color-surface-2)]'
			}`}
		>
			{label}
		</button>
	)
}

function FilterGroup({
	title,
	options,
	selected,
	onChange,
	headerExtra,
	optionLabel = shorten,
}: {
	title: string
	options: string[]
	selected: string[]
	onChange: (next: string[]) => void
	headerExtra?: ReactNode
	optionLabel?: (iri: string) => string
}) {
	const toggle = (v: string) =>
		onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v])
	if (options.length === 0) return null
	return (
		<div className="flex flex-col gap-1.5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium text-[var(--color-muted)]">{title}</span>
				{headerExtra}
			</div>
			<div className="flex flex-wrap gap-1">
				{options.slice(0, 60).map((o) => (
					<ChipToggle
						key={o}
						label={optionLabel(o)}
						title={o}
						active={selected.includes(o)}
						onToggle={() => toggle(o)}
					/>
				))}
			</div>
		</div>
	)
}

export function ViewBuilder() {
	const {
		view,
		setView,
		resetView,
		layout,
		setLayout,
		spacing,
		setSpacing,
		showBlankNodes,
		setShowBlankNodes,
		webgl,
		setWebgl,
		aggregate,
		setAggregate,
		hideSchema,
		setHideSchema,
		saved,
		saveCurrent,
		loadSaved,
		deleteSaved,
	} = useViewStore()
	const [saveName, setSaveName] = useState('')
	const focus = useSelectionStore((s) => s.focus)
	const setFocus = useSelectionStore((s) => s.setFocus)
	const selected = useSelectionStore((s) => s.selected)

	const predicates = useSelect(QUERY_PREDICATES)
	const namespaces = useSelect(QUERY_NAMESPACES)

	// Class filter source depends on content type: in an A-Box view, classes are the domain classes
	// with instance counts (filtering selects *instances of* the class); in a T-Box view they are
	// the class definitions.
	const profile = useProfile()
	const override = useModeStore((s) => s.override)
	const abox = isAboxView(profile.data?.mode, override)

	// Named-graph switcher: list the dataset's data graphs (exclude SHACL shapes graphs).
	const datasets = useDatasets()
	const health = useHealth()
	const setGraph = useSetGraph()
	const currentGraph = health.data?.fuseki.graph ?? ''
	const namedGraphs = (datasets.data?.graphs ?? []).filter(
		(g) => /^(https?|urn):/.test(g.graph) && !g.graph.endsWith('-shapes'),
	)
	const tboxClasses = useSelect(QUERY_CLASSES, !abox)
	const aboxCounts = new Map((profile.data?.classes ?? []).map((c) => [c.iri, c]))
	const classOptions = abox
		? (profile.data?.classes ?? []).map((c) => c.iri)
		: values(tboxClasses.data, 'cls')
	const classLabel = (iri: string) => {
		if (!abox) return shorten(iri)
		const c = aboxCounts.get(iri)
		return `${c?.label ?? shorten(iri)} (${c?.instances ?? 0})`
	}

	return (
		<div className="flex flex-col gap-3">
			{namedGraphs.length > 0 && (
				<label
					className="flex items-center gap-2 text-xs text-[var(--color-muted)]"
					htmlFor="graph"
				>
					Graph
					<select
						id="graph"
						value={currentGraph}
						disabled={setGraph.isPending}
						onChange={(e) => setGraph.mutate(e.target.value)}
						className="h-8 min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm"
					>
						<option value="">default graph</option>
						{namedGraphs.map((g) => (
							<option key={g.graph} value={g.graph}>
								{g.graph.split('/').slice(-2).join('/')} ({g.triples.toLocaleString()})
							</option>
						))}
					</select>
				</label>
			)}

			<Input
				placeholder="Filter by label…"
				value={view.text}
				onChange={(e) => setView({ text: e.target.value })}
			/>

			<div className="flex items-center gap-2">
				<label className="text-xs text-[var(--color-muted)]" htmlFor="layout">
					Layout
				</label>
				<select
					id="layout"
					value={layout}
					onChange={(e) => setLayout(e.target.value as LayoutName)}
					className="h-8 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm"
				>
					{LAYOUTS.map((l) => (
						<option key={l} value={l}>
							{l}
						</option>
					))}
				</select>
				<label className="text-xs text-[var(--color-muted)]" htmlFor="limit">
					Limit
				</label>
				<Input
					id="limit"
					type="number"
					className="w-20"
					value={view.limit}
					onChange={(e) => setView({ limit: Number(e.target.value) || 1 })}
				/>
			</div>

			<label
				className="flex items-center gap-2 text-xs text-[var(--color-muted)]"
				htmlFor="spacing"
			>
				Spacing
				<input
					id="spacing"
					type="range"
					min={0.4}
					max={3}
					step={0.1}
					value={spacing}
					onChange={(e) => setSpacing(Number(e.target.value))}
					className="flex-1 accent-[var(--color-primary)]"
				/>
				<span className="w-8 text-right tabular-nums">{spacing.toFixed(1)}×</span>
			</label>

			<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
				<input type="checkbox" checked={focus} onChange={(e) => setFocus(e.target.checked)} />
				Focus: show only the selected node + its neighbors
			</label>
			<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
				<input
					type="checkbox"
					checked={showBlankNodes}
					onChange={(e) => setShowBlankNodes(e.target.checked)}
				/>
				Show blank nodes (union/intersection lists are always collapsed)
			</label>
			{!abox && (
				<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
					<input
						type="checkbox"
						checked={hideSchema}
						onChange={(e) => setHideSchema(e.target.checked)}
					/>
					Hide schema scaffolding (owl:Class/ObjectProperty… + rdf:type edges)
				</label>
			)}
			{(profile.data?.instanceCount ?? 0) > 0 && (
				<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
					<input
						type="checkbox"
						checked={aggregate}
						onChange={(e) => setAggregate(e.target.checked)}
					/>
					Aggregate by class (overview: classes + relation volume)
				</label>
			)}
			<label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
				<input type="checkbox" checked={webgl} onChange={(e) => setWebgl(e.target.checked)} />
				WebGL renderer (faster for large graphs · experimental)
			</label>
			{focus && !selected && (
				<p className="text-[11px] text-[var(--color-warning)]">
					Click a node to focus on it — click neighbors to walk the graph.
				</p>
			)}

			<FilterGroup
				title={abox ? 'Classes (instances of)' : 'Classes'}
				options={classOptions}
				selected={view.classes}
				onChange={(classes) => setView({ classes })}
				optionLabel={classLabel}
			/>
			<FilterGroup
				title="Relations (predicates)"
				options={values(predicates.data, 'p')}
				selected={view.relations}
				onChange={(relations) => setView({ relations })}
				headerExtra={
					<select
						value={view.relationMode ?? 'has'}
						onChange={(e) =>
							setView({ relationMode: e.target.value as OntologyView['relationMode'] })
						}
						title="How the selected predicates are applied"
						className="h-6 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-[11px]"
					>
						<option value="has">has</option>
						<option value="hasNot">has not</option>
						<option value="hard">hard filter (edges only)</option>
					</select>
				}
			/>
			<FilterGroup
				title="Namespaces"
				options={values(namespaces.data, 'ns')}
				selected={view.prefixes}
				onChange={(prefixes) => setView({ prefixes })}
			/>

			<div className="flex gap-1.5">
				<Input
					placeholder="Save view as…"
					value={saveName}
					onChange={(e) => setSaveName(e.target.value)}
				/>
				<Button
					variant="outline"
					size="icon"
					title="Save current view"
					disabled={!saveName.trim()}
					onClick={() => {
						saveCurrent(saveName.trim())
						setSaveName('')
					}}
				>
					<Save className="size-4" />
				</Button>
				<Button variant="ghost" size="icon" title="Reset filters" onClick={resetView}>
					<RotateCcw className="size-4" />
				</Button>
			</div>

			{saved.length > 0 && (
				<div className="flex flex-col gap-1">
					<span className="text-xs font-medium text-[var(--color-muted)]">Saved views</span>
					{saved.map((v) => (
						<div key={v.id} className="flex items-center gap-1">
							<button
								type="button"
								onClick={() => loadSaved(v.id)}
								className="flex-1 truncate rounded px-1.5 py-1 text-left text-xs hover:bg-[var(--color-surface-2)]"
							>
								{v.name}
							</button>
							<button
								type="button"
								onClick={() => deleteSaved(v.id)}
								className="text-xs text-[var(--color-muted)] hover:text-[var(--color-danger)]"
							>
								✕
							</button>
						</div>
					))}
				</div>
			)}
		</div>
	)
}

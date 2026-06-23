import cytoscape from 'cytoscape'
import { Loader2, Network } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAggregate, useNodeLabels, useProfile, useViewGraph } from '@/lib/api/hooks'
import { shouldAutoRender } from '@/lib/view-policy'
import { effectiveMode, useModeStore } from '@/stores/mode-store'
import { useSelectionStore } from '@/stores/selection-store'
import { useViewStore } from '@/stores/view-store'
import { buildAggregateElements, buildElements } from './elements'
import { registerCytoscape } from './register'
import { cyStylesheet, layoutOptions } from './styles'

registerCytoscape()

export function GraphCanvas() {
	const view = useViewStore((s) => s.view)
	const layout = useViewStore((s) => s.layout)
	const spacing = useViewStore((s) => s.spacing)
	const showBlankNodes = useViewStore((s) => s.showBlankNodes)
	const hideSchema = useViewStore((s) => s.hideSchema)
	const webgl = useViewStore((s) => s.webgl)
	const aggregate = useViewStore((s) => s.aggregate)
	const select = useSelectionStore((s) => s.select)
	const selected = useSelectionStore((s) => s.selected)
	const focus = useSelectionStore((s) => s.focus)

	const containerRef = useRef<HTMLDivElement | null>(null)
	const cyRef = useRef<cytoscape.Core | null>(null)
	const [cyGen, setCyGen] = useState(0)

	const profile = useProfile()
	const override = useModeStore((s) => s.override)
	const mode = effectiveMode(profile.data?.mode, override)
	// Aggregation only applies when there is A-Box data; ignore a stale toggle on a pure T-Box.
	const aggregating = aggregate && (profile.data?.instanceCount ?? 0) > 0
	const tooLarge =
		!aggregating &&
		!profile.isLoading &&
		!shouldAutoRender(mode, profile.data?.instanceCount ?? 0, view)
	const gated = profile.isLoading || tooLarge

	const graphQuery = useViewGraph(view, !aggregating && !gated)
	const aggQuery = useAggregate(aggregating && !profile.isLoading)

	const baseElements = useMemo(
		() => (graphQuery.data ? buildElements(graphQuery.data, { showBlankNodes, hideSchema }) : []),
		[graphQuery.data, showBlankNodes, hideSchema],
	)
	// Nodes that rendered with only their local name — their rdfs:label may live in another graph.
	const unlabeled = useMemo(
		() =>
			baseElements
				.filter((el) => !el.data.source && el.data.labeled === false)
				.map((el) => String(el.data.id))
				.filter((id) => /^(https?|urn):/.test(id)),
		[baseElements],
	)
	const nodeLabels = useNodeLabels(aggregating ? [] : unlabeled)
	// Patch in any labels found elsewhere in the dataset.
	const instanceElements = useMemo(() => {
		const m = nodeLabels.data
		if (!m || Object.keys(m).length === 0) return baseElements
		return baseElements.map((el) =>
			!el.data.source && m[el.data.id as string]
				? { ...el, data: { ...el.data, label: m[el.data.id as string] } }
				: el,
		)
	}, [baseElements, nodeLabels.data])
	// Focus (ego) view: keep the selected node, its 1-hop neighbours, and the edges between them.
	const focused = useMemo(() => {
		if (!focus || !selected) return instanceElements
		const keptEdges = instanceElements.filter(
			(el) => el.data.source && (el.data.source === selected || el.data.target === selected),
		)
		const keep = new Set<string>([selected])
		for (const e of keptEdges) {
			keep.add(e.data.source as string)
			keep.add(e.data.target as string)
		}
		const keptNodes = instanceElements.filter(
			(el) => !el.data.source && keep.has(el.data.id as string),
		)
		return [...keptNodes, ...keptEdges]
	}, [instanceElements, focus, selected])

	const elements = useMemo(
		() =>
			aggregating
				? buildAggregateElements(aggQuery.data ?? [], profile.data?.classes ?? [])
				: focused,
		[aggregating, aggQuery.data, profile.data, focused],
	)

	// Legend: distinct node kinds (rdf:type) → color (instance view only).
	const legend = useMemo(() => {
		const m = new Map<string, string>()
		for (const el of elements) {
			const label = el.data.typeLabel as string | undefined
			if (!el.data.source && label) m.set(label, el.data.color as string)
		}
		return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
	}, [elements])

	const isFetching = aggregating ? aggQuery.isFetching : graphQuery.isFetching
	const error = aggregating ? aggQuery.error : graphQuery.error

	// (Re)create the Cytoscape instance — only on mount and when the WebGL flag toggles (the renderer
	// is fixed at construction). Tap handlers read the stable zustand action.
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-init only on webgl change
	useEffect(() => {
		if (!containerRef.current) return
		const cy = cytoscape({
			container: containerRef.current,
			style: cyStylesheet,
			wheelSensitivity: 1,
			...(webgl ? { renderer: { name: 'canvas', webgl: true } as never } : {}),
		})
		cyRef.current = cy
		cy.on('tap', 'node', (e) => select(e.target.id()))
		cy.on('tap', (e) => {
			if (e.target === cy) select(null)
		})
		if (import.meta.env.DEV) (window as unknown as { __cy?: cytoscape.Core }).__cy = cy
		setCyGen((g) => g + 1)
		return () => {
			cy.destroy()
			cyRef.current = null
		}
	}, [webgl])

	// Sync elements + layout into the live instance (also runs right after a (re)create via cyGen).
	useEffect(() => {
		const cy = cyRef.current
		if (!cy) return
		cy.batch(() => {
			cy.elements().remove()
			if (elements.length) cy.add(elements)
		})
		if (elements.length) cy.layout(layoutOptions(layout, spacing)).run()
	}, [elements, layout, spacing, cyGen])

	// Reflect external selection; reveal an off-screen node (e.g. selected from the editor).
	useEffect(() => {
		const cy = cyRef.current
		if (!cy) return
		cy.$(':selected').unselect()
		if (!selected) return
		const node = cy.getElementById(selected)
		if (node.empty()) return
		node.select()
		const rp = node.renderedPosition()
		const margin = 24
		if (
			rp.x < margin ||
			rp.y < margin ||
			rp.x > cy.width() - margin ||
			rp.y > cy.height() - margin
		) {
			cy.animate({ center: { eles: node } }, { duration: 300 })
		}
	}, [selected])

	const overlay = profile.isLoading
		? { title: 'analyzing dataset…', sub: '', spin: true }
		: tooLarge
			? {
					title: `Large dataset (${(profile.data?.instanceCount ?? 0).toLocaleString()} instances)`,
					sub: 'Pick a class, label search, or relation to render a slice — or use Aggregate for a class-level overview.',
					spin: false,
				}
			: !isFetching && elements.length === 0
				? {
						title: 'No triples match this view.',
						sub: 'Upload a .ttl, relax the filters, or switch graph.',
						spin: false,
					}
				: null

	return (
		<div className="relative h-full w-full">
			<div ref={containerRef} className="h-full w-full" />
			{isFetching && (
				<div className="absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-md bg-[var(--color-surface-2)] px-2 py-1 text-xs text-[var(--color-muted)]">
					<Loader2 className="size-3 animate-spin" /> loading…
				</div>
			)}
			{error && (
				<div className="absolute left-3 top-3 z-10 rounded-md bg-[var(--color-danger)]/20 px-2 py-1 text-xs text-[var(--color-danger)]">
					{(error as Error).message}
				</div>
			)}
			{overlay && (
				<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-[var(--color-muted)]">
					{overlay.spin ? (
						<Loader2 className="size-5 animate-spin opacity-60" />
					) : (
						<Network className="size-8 opacity-40" />
					)}
					<p className="text-sm">{overlay.title}</p>
					{overlay.sub && <p className="text-xs">{overlay.sub}</p>}
				</div>
			)}
			{!aggregating && legend.length > 0 && (
				<div className="absolute bottom-3 left-3 z-10 flex max-w-[60%] flex-wrap gap-x-3 gap-y-1 rounded-md bg-[var(--color-surface-2)]/90 px-2 py-1.5 text-[11px]">
					{legend.map(([label, color]) => (
						<span key={label} className="flex items-center gap-1 text-[var(--color-muted)]">
							<span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
							{label}
						</span>
					))}
				</div>
			)}
		</div>
	)
}

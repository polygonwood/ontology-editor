import type cytoscape from 'cytoscape'
import { Loader2, Network } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'
import { useViewGraph } from '@/lib/api/hooks'
import { useSelectionStore } from '@/stores/selection-store'
import { useViewStore } from '@/stores/view-store'
import { buildElements } from './elements'
import { registerCytoscape } from './register'
import { cyStylesheet, layoutOptions } from './styles'

registerCytoscape()

export function GraphCanvas() {
	const view = useViewStore((s) => s.view)
	const layout = useViewStore((s) => s.layout)
	const select = useSelectionStore((s) => s.select)
	const selected = useSelectionStore((s) => s.selected)
	const focus = useSelectionStore((s) => s.focus)
	const cyRef = useRef<cytoscape.Core | null>(null)

	const { data: triples, isFetching, error } = useViewGraph(view)
	const allElements = useMemo(() => (triples ? buildElements(triples) : []), [triples])

	// Focus (ego) view: when enabled and a node is selected, keep only that node, its 1-hop
	// neighbours, and the edges between them. Computed in-memory from the loaded subgraph.
	const elements = useMemo(() => {
		if (!focus || !selected) return allElements
		const keptEdges = allElements.filter(
			(el) => el.data.source && (el.data.source === selected || el.data.target === selected),
		)
		const keep = new Set<string>([selected])
		for (const e of keptEdges) {
			keep.add(e.data.source as string)
			keep.add(e.data.target as string)
		}
		const keptNodes = allElements.filter((el) => !el.data.source && keep.has(el.data.id as string))
		return [...keptNodes, ...keptEdges]
	}, [allElements, focus, selected])

	// Re-run layout when the displayed elements change.
	// biome-ignore lint/correctness/useExhaustiveDependencies: layout re-run keyed on elements + layout
	useEffect(() => {
		const cy = cyRef.current
		if (!cy || elements.length === 0) return
		cy.layout(layoutOptions(layout)).run()
	}, [elements, layout])

	// Reflect external selection onto the graph.
	useEffect(() => {
		const cy = cyRef.current
		if (!cy) return
		cy.$(':selected').unselect()
		if (selected) cy.getElementById(selected).select()
	}, [selected])

	const onCy = (cy: cytoscape.Core) => {
		if (cyRef.current === cy) return
		cyRef.current = cy
		cy.on('tap', 'node', (e) => select(e.target.id()))
		cy.on('tap', (e) => {
			if (e.target === cy) select(null)
		})
		// Dev-only hook so automated checks can locate nodes on the canvas.
		if (import.meta.env.DEV) (window as unknown as { __cy?: cytoscape.Core }).__cy = cy
	}

	return (
		<div className="relative h-full w-full">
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
			{!isFetching && elements.length === 0 ? (
				<div className="flex h-full flex-col items-center justify-center gap-2 text-[var(--color-muted)]">
					<Network className="size-8 opacity-40" />
					<p className="text-sm">No triples match this view.</p>
					<p className="text-xs">Upload a .ttl file or relax the filters.</p>
				</div>
			) : (
				<CytoscapeComponent
					elements={elements}
					stylesheet={cyStylesheet}
					layout={layoutOptions(layout)}
					cy={onCy}
					style={{ width: '100%', height: '100%' }}
					wheelSensitivity={1}
				/>
			)}
		</div>
	)
}

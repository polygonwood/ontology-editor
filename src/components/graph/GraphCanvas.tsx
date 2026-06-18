import type cytoscape from 'cytoscape'
import { Loader2, Network } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'
import { useProfile, useViewGraph } from '@/lib/api/hooks'
import { shouldAutoRender } from '@/lib/view-policy'
import { effectiveMode, useModeStore } from '@/stores/mode-store'
import { useSelectionStore } from '@/stores/selection-store'
import { useViewStore } from '@/stores/view-store'
import { buildElements } from './elements'
import { registerCytoscape } from './register'
import { cyStylesheet, layoutOptions } from './styles'

registerCytoscape()

export function GraphCanvas() {
	const view = useViewStore((s) => s.view)
	const layout = useViewStore((s) => s.layout)
	const spacing = useViewStore((s) => s.spacing)
	const showBlankNodes = useViewStore((s) => s.showBlankNodes)
	const select = useSelectionStore((s) => s.select)
	const selected = useSelectionStore((s) => s.selected)
	const focus = useSelectionStore((s) => s.focus)
	const cyRef = useRef<cytoscape.Core | null>(null)

	const profile = useProfile()
	const override = useModeStore((s) => s.override)
	const mode = effectiveMode(profile.data?.mode, override)
	// Don't query until the profile is known, so a large A-Box never auto-renders before we can gate it.
	const tooLarge =
		!profile.isLoading && !shouldAutoRender(mode, profile.data?.instanceCount ?? 0, view)
	const gated = profile.isLoading || tooLarge
	const { data: triples, isFetching, error } = useViewGraph(view, !gated)
	const allElements = useMemo(
		() => (triples ? buildElements(triples, { showBlankNodes }) : []),
		[triples, showBlankNodes],
	)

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

	// Legend: distinct node kinds (rdf:type) → color, from the currently displayed nodes.
	const legend = useMemo(() => {
		const m = new Map<string, string>()
		for (const el of elements) {
			const label = el.data.typeLabel as string | undefined
			if (!el.data.source && label) m.set(label, el.data.color as string)
		}
		return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
	}, [elements])

	// Re-run layout when the displayed elements, layout, or spacing change.
	// biome-ignore lint/correctness/useExhaustiveDependencies: layout re-run keyed on elements + layout + spacing
	useEffect(() => {
		const cy = cyRef.current
		if (!cy || elements.length === 0) return
		cy.layout(layoutOptions(layout, spacing)).run()
	}, [elements, layout, spacing])

	// Reflect external selection onto the graph, and reveal the node if it's off-screen
	// (e.g. selected from the editor's relation/usage links) without jumping for visible clicks.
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
		const offscreen =
			rp.x < margin || rp.y < margin || rp.x > cy.width() - margin || rp.y > cy.height() - margin
		if (offscreen) cy.animate({ center: { eles: node } }, { duration: 300 })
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
			{profile.isLoading ? (
				<div className="flex h-full flex-col items-center justify-center gap-2 text-[var(--color-muted)]">
					<Loader2 className="size-5 animate-spin opacity-60" />
					<p className="text-sm">analyzing dataset…</p>
				</div>
			) : tooLarge ? (
				<div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-[var(--color-muted)]">
					<Network className="size-8 opacity-40" />
					<p className="text-sm">
						Large dataset ({(profile.data?.instanceCount ?? 0).toLocaleString()} instances)
					</p>
					<p className="text-xs">
						Pick a class, type a label search, or choose a relation to render a slice — the whole
						A-Box is too big to draw at once.
					</p>
				</div>
			) : !isFetching && elements.length === 0 ? (
				<div className="flex h-full flex-col items-center justify-center gap-2 text-[var(--color-muted)]">
					<Network className="size-8 opacity-40" />
					<p className="text-sm">No triples match this view.</p>
					<p className="text-xs">Upload a .ttl file or relax the filters.</p>
				</div>
			) : (
				<CytoscapeComponent
					elements={elements}
					stylesheet={cyStylesheet}
					layout={layoutOptions(layout, spacing)}
					cy={onCy}
					style={{ width: '100%', height: '100%' }}
					wheelSensitivity={1}
				/>
			)}
			{legend.length > 0 && (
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

import { MousePointerClick } from 'lucide-react'
import { useEntity, useValidation } from '@/lib/api/hooks'
import { shorten } from '@/lib/rdf/prefixes'
import { useSelectionStore } from '@/stores/selection-store'
import { PropertyEditor } from './PropertyEditor'
import { RelationEditor } from './RelationEditor'
import { ShaclBadges } from './ShaclBadges'

export function EntityPanel() {
	const selected = useSelectionStore((s) => s.selected)
	const { data: entity, isLoading, error } = useEntity(selected)
	const validation = useValidation(selected)

	if (!selected) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-2 text-center text-[var(--color-muted)]">
				<MousePointerClick className="size-7 opacity-40" />
				<p className="text-sm">Select a node to inspect and edit it.</p>
			</div>
		)
	}

	if (isLoading) return <p className="text-xs text-[var(--color-muted)]">loading entity…</p>
	if (error) return <p className="text-xs text-[var(--color-danger)]">{(error as Error).message}</p>
	if (!entity) return null

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-1">
				<h2 className="break-words font-semibold">{entity.label}</h2>
				<span className="break-all text-[11px] text-[var(--color-muted)]">{entity.iri}</span>
				{entity.types.length > 0 && (
					<div className="flex flex-wrap gap-1">
						{entity.types.map((t) => (
							<span
								key={t}
								title={t}
								className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-accent)]"
							>
								{shorten(t)}
							</span>
						))}
					</div>
				)}
			</div>

			<ShaclBadges
				results={validation.data?.results ?? []}
				hasShapes={validation.data?.hasShapes ?? false}
				loading={validation.isLoading}
			/>

			<PropertyEditor iri={entity.iri} properties={entity.properties} />
			<RelationEditor iri={entity.iri} relations={entity.relations} incoming={entity.incoming} />
		</div>
	)
}

import { MousePointerClick, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useEntity, usePropertyUsage, useUpdate, useValidation } from '@/lib/api/hooks'
import { localName, shorten } from '@/lib/rdf/prefixes'
import { buildDeleteEntity } from '@/lib/sparql/builders'
import { useSelectionStore } from '@/stores/selection-store'
import { Button } from '../ui/button'
import { PropertyEditor } from './PropertyEditor'
import { RelationEditor } from './RelationEditor'
import { ShaclBadges } from './ShaclBadges'

export function EntityPanel() {
	const select = useSelectionStore((s) => s.select)
	const selected = useSelectionStore((s) => s.selected)
	const { data: entity, isLoading, error } = useEntity(selected)
	const validation = useValidation(selected)
	const usage = usePropertyUsage(selected)
	const update = useUpdate()

	const deleteEntity = async () => {
		if (!entity) return
		if (
			!confirm(`Delete ${entity.label} and all triples that reference it? This cannot be undone.`)
		)
			return
		try {
			await update.mutateAsync(buildDeleteEntity(entity.iri))
			toast.success(`Deleted ${entity.label}`)
			select(null)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed')
		}
	}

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
				<div className="flex items-start justify-between gap-2">
					<h2 className="break-words font-semibold">{entity.label}</h2>
					<Button
						variant="ghost"
						size="icon"
						title="Delete this entity (and references to it)"
						disabled={update.isPending}
						onClick={deleteEntity}
						className="shrink-0 hover:text-[var(--color-danger)]"
					>
						<Trash2 className="size-4" />
					</Button>
				</div>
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

			{(usage.data?.length ?? 0) > 0 && (
				<section className="flex flex-col gap-1.5">
					<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
						Used by classes ({usage.data?.length})
					</h3>
					<div className="flex flex-wrap gap-1">
						{usage.data?.map((u) => (
							<button
								key={u.cls}
								type="button"
								onClick={() => select(u.cls)}
								title={`${u.cls}\nvia: ${u.via.join(', ')}`}
								className="flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-primary)] hover:bg-[var(--color-surface-2)]"
							>
								{localName(u.cls)}
								<span className="text-[9px] text-[var(--color-muted)]">{u.via.join('/')}</span>
							</button>
						))}
					</div>
				</section>
			)}

			<PropertyEditor iri={entity.iri} properties={entity.properties} />
			<RelationEditor iri={entity.iri} relations={entity.relations} incoming={entity.incoming} />
		</div>
	)
}

import { ArrowRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUpdate } from '@/lib/api/hooks'
import { expand, localName, shorten } from '@/lib/rdf/prefixes'
import { buildDeleteRelation, buildInsertRelation } from '@/lib/sparql/builders'
import { useSelectionStore } from '@/stores/selection-store'
import type { EntityField } from '@/types/ontology'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

function RelationRow({ iri, field }: { iri: string; field: EntityField }) {
	const update = useUpdate()
	const select = useSelectionStore((s) => s.select)
	const remove = async () => {
		try {
			await update.mutateAsync(buildDeleteRelation(iri, field.predicate, field.value))
			toast.success(`Removed ${shorten(field.predicate)}`)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed')
		}
	}
	return (
		<div className="flex items-center gap-1 text-xs">
			<span className="shrink-0 text-[var(--color-muted)]" title={field.predicate}>
				{field.predicateLabel}
			</span>
			<ArrowRight className="size-3 shrink-0 text-[var(--color-muted)]" />
			<button
				type="button"
				onClick={() => select(field.value)}
				className="flex-1 truncate text-left text-[var(--color-primary)] hover:underline"
				title={field.value}
			>
				{localName(field.value)}
			</button>
			{field.derived ? (
				<span
					className="shrink-0 text-[10px] text-[var(--color-muted)]"
					title="Member of a union/intersection list — edit the list definition to change it"
				>
					∪
				</span>
			) : (
				<button
					type="button"
					onClick={remove}
					disabled={update.isPending}
					className="text-[var(--color-muted)] hover:text-[var(--color-danger)]"
				>
					<Trash2 className="size-3.5" />
				</button>
			)}
		</div>
	)
}

function AddRelation({ iri }: { iri: string }) {
	const update = useUpdate()
	const [predicate, setPredicate] = useState('')
	const [target, setTarget] = useState('')
	const add = async () => {
		try {
			await update.mutateAsync(buildInsertRelation(iri, expand(predicate), expand(target)))
			toast.success('Relation added')
			setPredicate('')
			setTarget('')
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Add failed')
		}
	}
	return (
		<div className="flex gap-1">
			<Input
				placeholder="predicate (IRI or prefix:name)"
				value={predicate}
				onChange={(e) => setPredicate(e.target.value)}
			/>
			<Input
				placeholder="target (IRI or prefix:name)"
				value={target}
				onChange={(e) => setTarget(e.target.value)}
			/>
			<Button
				variant="outline"
				size="icon"
				title="Add relation"
				disabled={!predicate.trim() || !target.trim() || update.isPending}
				onClick={add}
			>
				<Plus className="size-4" />
			</Button>
		</div>
	)
}

export function RelationEditor({
	iri,
	relations,
	incoming,
}: {
	iri: string
	relations: EntityField[]
	incoming: EntityField[]
}) {
	const select = useSelectionStore((s) => s.select)
	return (
		<>
			<section className="flex flex-col gap-2">
				<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
					Relations ({relations.length})
				</h3>
				{relations.map((f) => (
					<RelationRow key={`${f.predicate}-${f.value}`} iri={iri} field={f} />
				))}
				<AddRelation iri={iri} />
			</section>
			{incoming.length > 0 && (
				<section className="flex flex-col gap-1">
					<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
						Referenced by ({incoming.length})
					</h3>
					{incoming.slice(0, 50).map((f) => (
						<div key={`${f.predicate}-${f.value}`} className="flex items-center gap-1 text-xs">
							<button
								type="button"
								onClick={() => select(f.value)}
								className="flex-1 truncate text-left text-[var(--color-accent)] hover:underline"
								title={f.value}
							>
								{localName(f.value)}
							</button>
							<ArrowRight className="size-3 shrink-0 text-[var(--color-muted)]" />
							<span className="shrink-0 text-[var(--color-muted)]">{f.predicateLabel}</span>
						</div>
					))}
				</section>
			)}
		</>
	)
}

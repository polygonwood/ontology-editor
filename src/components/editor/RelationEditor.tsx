import { ArrowRight, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useSelect, useUpdate } from '@/lib/api/hooks'
import {
	expand,
	localName,
	namespaceOf,
	registerNamespacePrefixes,
	shorten,
} from '@/lib/rdf/prefixes'
import { buildDeleteRelation, buildInsertRelation, QUERY_CLASS_LIST } from '@/lib/sparql/builders'
import { useSelectionStore } from '@/stores/selection-store'
import type { EntityField } from '@/types/ontology'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

/** Predicates commonly used to relate classes/properties — offered as quick suggestions. */
const COMMON_PREDICATES = [
	'rdfs:subClassOf',
	'rdfs:domain',
	'rdfs:range',
	'rdfs:subPropertyOf',
	'rdf:type',
	'owl:equivalentClass',
	'owl:equivalentProperty',
	'owl:inverseOf',
	'owl:disjointWith',
	'skos:broader',
	'skos:narrower',
]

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

	// Existing classes in the dataset, as compact CURIEs, for the target picker.
	const classes = useSelect(QUERY_CLASS_LIST)
	const classOptions = useMemo(() => {
		const iris: { iri: string; label?: string }[] = []
		const seen = new Set<string>()
		for (const b of classes.data?.results.bindings ?? []) {
			const cls = b.cls?.value
			if (!cls || seen.has(cls)) continue
			seen.add(cls)
			iris.push({ iri: cls, label: b.label?.value })
		}
		// Make sure these namespaces have a prefix, so options can show `prefix:Local` (and the value
		// the user picks still expands back to the full IRI on save).
		registerNamespacePrefixes(iris.map((x) => namespaceOf(x.iri)))
		// value = `prefix:Local` (compact, typeable); label adds the rdfs:label to keep the list readable.
		return iris.map(({ iri, label }) => {
			const value = shorten(iri)
			return { value, label: label ? `${value} — ${label}` : value }
		})
	}, [classes.data])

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
				list="rel-predicates"
				placeholder="predicate (pick or type)"
				value={predicate}
				onChange={(e) => setPredicate(e.target.value)}
			/>
			<datalist id="rel-predicates">
				{COMMON_PREDICATES.map((p) => (
					<option key={p} value={p} />
				))}
			</datalist>
			<Input
				list="rel-targets"
				placeholder="target class (pick or type)"
				value={target}
				onChange={(e) => setTarget(e.target.value)}
			/>
			<datalist id="rel-targets">
				{classOptions.map((o) => (
					<option key={o.value} value={o.value} label={o.label} />
				))}
			</datalist>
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
	// Group incoming references by the reference type (predicate: domain, range, …), then sort the
	// referencing entities alphabetically within each group.
	const sortedIncoming = useMemo(
		() =>
			[...incoming].sort((a, b) => {
				const byType = (a.predicateLabel || a.predicate).localeCompare(
					b.predicateLabel || b.predicate,
				)
				return byType !== 0 ? byType : localName(a.value).localeCompare(localName(b.value))
			}),
		[incoming],
	)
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
					{sortedIncoming.slice(0, 50).map((f) => (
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

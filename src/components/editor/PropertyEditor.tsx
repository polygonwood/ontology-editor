import { Check, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUpdate } from '@/lib/api/hooks'
import { shorten } from '@/lib/rdf/prefixes'
import { buildDeleteLiteral, buildInsertLiteral, buildReplaceLiteral } from '@/lib/sparql/builders'
import type { EntityField } from '@/types/ontology'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

function PropertyRow({ iri, field }: { iri: string; field: EntityField }) {
	const update = useUpdate()
	const [value, setValue] = useState(field.value)
	const dirty = value !== field.value

	const save = async () => {
		try {
			await update.mutateAsync(
				buildReplaceLiteral(iri, field.predicate, field.value, value, field.datatype, field.lang),
			)
			toast.success(`Updated ${shorten(field.predicate)}`)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Update failed')
			setValue(field.value)
		}
	}

	const remove = async () => {
		try {
			await update.mutateAsync(
				buildDeleteLiteral(iri, field.predicate, field.value, field.datatype, field.lang),
			)
			toast.success(`Removed ${shorten(field.predicate)}`)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed')
		}
	}

	return (
		<div className="flex flex-col gap-0.5">
			<span className="truncate text-[11px] text-[var(--color-muted)]" title={field.predicate}>
				{field.predicateLabel}
				{field.lang ? ` @${field.lang}` : ''}
			</span>
			<div className="flex gap-1">
				<Input value={value} onChange={(e) => setValue(e.target.value)} />
				<Button
					variant="outline"
					size="icon"
					title="Save"
					disabled={!dirty || update.isPending}
					onClick={save}
				>
					<Check className="size-4" />
				</Button>
				<Button
					variant="ghost"
					size="icon"
					title="Remove"
					onClick={remove}
					disabled={update.isPending}
				>
					<Trash2 className="size-4" />
				</Button>
			</div>
		</div>
	)
}

function AddProperty({ iri }: { iri: string }) {
	const update = useUpdate()
	const [predicate, setPredicate] = useState('')
	const [value, setValue] = useState('')

	const add = async () => {
		try {
			await update.mutateAsync(buildInsertLiteral(iri, predicate.trim(), value))
			toast.success('Property added')
			setPredicate('')
			setValue('')
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Add failed')
		}
	}

	return (
		<div className="flex gap-1">
			<Input
				placeholder="predicate IRI"
				value={predicate}
				onChange={(e) => setPredicate(e.target.value)}
			/>
			<Input placeholder="value" value={value} onChange={(e) => setValue(e.target.value)} />
			<Button
				variant="outline"
				size="icon"
				title="Add property"
				disabled={!predicate.trim() || !value || update.isPending}
				onClick={add}
			>
				<Plus className="size-4" />
			</Button>
		</div>
	)
}

export function PropertyEditor({ iri, properties }: { iri: string; properties: EntityField[] }) {
	return (
		<section className="flex flex-col gap-2">
			<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
				Properties ({properties.length})
			</h3>
			{properties.map((f) => (
				<PropertyRow key={`${f.predicate}-${f.value}`} iri={iri} field={f} />
			))}
			<AddProperty iri={iri} />
		</section>
	)
}

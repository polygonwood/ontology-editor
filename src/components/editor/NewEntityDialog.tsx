import { Loader2, Plus, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useProfile, useSelect, useUpdate } from '@/lib/api/hooks'
import { expand, getPrefixes, prefixOf } from '@/lib/rdf/prefixes'
import { buildCreateEntity, QUERY_NAMESPACES } from '@/lib/sparql/builders'
import { effectiveMode, useModeStore } from '@/stores/mode-store'
import { useSelectionStore } from '@/stores/selection-store'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const TYPES = [
	{ value: 'http://www.w3.org/2002/07/owl#Class', label: 'Class (owl:Class)' },
	{ value: 'http://www.w3.org/2002/07/owl#ObjectProperty', label: 'Object property' },
	{ value: 'http://www.w3.org/2002/07/owl#DatatypeProperty', label: 'Datatype property' },
	{ value: 'http://www.w3.org/2002/07/owl#AnnotationProperty', label: 'Annotation property' },
]
const STANDARD = new Set(['rdf', 'rdfs', 'owl', 'xsd', 'sh', 'skos', 'dcterms', 'prov'])

/** A "home" namespace to default to: the first non-standard prefix, else skerpa, else any. */
function defaultNamespace(): string {
	const entries = Object.entries(getPrefixes())
	const own = entries.find(([p]) => !STANDARD.has(p))
	return (
		(own ?? entries.find(([p]) => p === 'skerpa') ?? entries[0])?.[1] ??
		'https://example.org/ontology#'
	)
}

/** label → PascalCase (class) or camelCase (property) local name. */
function deriveLocalName(label: string, isProperty: boolean): string {
	const words = label
		.trim()
		.split(/[^A-Za-z0-9]+/)
		.filter(Boolean)
	if (!words.length) return ''
	const pascal = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('')
	return isProperty ? pascal[0].toLowerCase() + pascal.slice(1) : pascal
}

function Dialog({ onClose }: { onClose: () => void }) {
	const update = useUpdate()
	const select = useSelectionStore((s) => s.select)
	const [type, setType] = useState(TYPES[0].value)
	const [namespace, setNamespace] = useState('')
	const [nsTouched, setNsTouched] = useState(false)
	const [local, setLocal] = useState('')
	const [localTouched, setLocalTouched] = useState(false)
	const [label, setLabel] = useState('')
	const [comment, setComment] = useState('')
	const [parent, setParent] = useState('')

	// Namespaces actually present in THIS dataset, most-used first — so the picker reflects the
	// connected dataset, not whatever was uploaded into a previous one.
	const nsQuery = useSelect(QUERY_NAMESPACES)
	const dataNamespaces = useMemo(
		() =>
			nsQuery.data?.results.bindings
				.map((b) => b.ns?.value)
				.filter((v): v is string => Boolean(v)) ?? [],
		[nsQuery.data],
	)
	// Default to the dataset's primary namespace; fall back to the curated default until it loads.
	useEffect(() => {
		if (!nsTouched) setNamespace(dataNamespaces[0] ?? defaultNamespace())
	}, [dataNamespaces, nsTouched])

	// Options: this dataset's namespaces first, then the curated defaults; labelled by prefix if known.
	const nsOptions = useMemo(() => {
		const seen = new Set<string>()
		const out: { ns: string; label: string }[] = []
		for (const ns of [...dataNamespaces, ...Object.values(getPrefixes())]) {
			if (!ns || seen.has(ns)) continue
			seen.add(ns)
			const p = prefixOf(ns)
			out.push({ ns, label: p ? `${p}: ${ns}` : ns })
		}
		return out
	}, [dataNamespaces])

	const setNs = (ns: string) => {
		setNamespace(ns)
		setNsTouched(true)
	}

	const isProperty = type.includes('Property')
	const fullIri = `${namespace}${local}`.trim()

	const onLabel = (v: string) => {
		setLabel(v)
		if (!localTouched) setLocal(deriveLocalName(v, isProperty))
	}
	const onType = (v: string) => {
		setType(v)
		if (!localTouched && label) setLocal(deriveLocalName(label, v.includes('Property')))
	}

	const submit = async () => {
		if (!local.trim() || !label.trim()) {
			toast.error('Local name and label are required')
			return
		}
		try {
			const q = buildCreateEntity(fullIri, type, label.trim(), {
				comment,
				parent: parent.trim() ? expand(parent.trim()) : undefined,
			})
			await update.mutateAsync(q)
			toast.success(`Created ${label.trim()}`)
			select(fullIri) // load it in the editor
			onClose()
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Create failed')
		}
	}

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: modal backdrop; closes on click-outside or Escape
		<div
			role="presentation"
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
			onClick={(e) => e.target === e.currentTarget && onClose()}
			onKeyDown={(e) => e.key === 'Escape' && onClose()}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Create entity"
				className="flex w-full max-w-md flex-col gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xl"
			>
				<div className="flex items-center justify-between">
					<h2 className="font-semibold">New entity</h2>
					<button
						type="button"
						onClick={onClose}
						className="text-[var(--color-muted)] hover:text-[var(--color-fg)]"
					>
						<X className="size-4" />
					</button>
				</div>

				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					Type
					<select
						value={type}
						onChange={(e) => onType(e.target.value)}
						className="h-8 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
					>
						{TYPES.map((t) => (
							<option key={t.value} value={t.value}>
								{t.label}
							</option>
						))}
					</select>
				</label>

				{/* biome-ignore lint/a11y/noLabelWithoutControl: the input is the control */}
				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					Label
					<Input
						value={label}
						placeholder="Human-readable name"
						onChange={(e) => onLabel(e.target.value)}
					/>
				</label>

				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					Namespace
					<select
						value={nsOptions.some((o) => o.ns === namespace) ? namespace : ''}
						onChange={(e) => e.target.value && setNs(e.target.value)}
						className="h-8 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
					>
						{!nsOptions.some((o) => o.ns === namespace) && <option value="">(custom)</option>}
						{nsOptions.map((o) => (
							<option key={o.ns} value={o.ns}>
								{o.label}
							</option>
						))}
					</select>
					<Input value={namespace} onChange={(e) => setNs(e.target.value)} />
				</label>

				{/* biome-ignore lint/a11y/noLabelWithoutControl: the input is the control */}
				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					Local name
					<Input
						value={local}
						placeholder={isProperty ? 'hasPart' : 'MyClass'}
						onChange={(e) => {
							setLocal(e.target.value)
							setLocalTouched(true)
						}}
					/>
				</label>

				{/* biome-ignore lint/a11y/noLabelWithoutControl: the input is the control */}
				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					{isProperty ? 'Sub-property of (optional)' : 'Sub-class of (optional)'}
					<Input
						value={parent}
						placeholder="IRI or prefix:Local"
						onChange={(e) => setParent(e.target.value)}
					/>
				</label>

				<label className="flex flex-col gap-1 text-xs text-[var(--color-muted)]">
					Comment (optional)
					<textarea
						value={comment}
						onChange={(e) => setComment(e.target.value)}
						rows={2}
						className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
					/>
				</label>

				<p className="break-all text-[11px] text-[var(--color-muted)]">
					IRI: <span className="text-[var(--color-fg)]">{fullIri || '—'}</span>
				</p>

				<div className="mt-1 flex justify-end gap-2">
					<Button variant="outline" size="sm" onClick={onClose} disabled={update.isPending}>
						Cancel
					</Button>
					<Button size="sm" onClick={submit} disabled={update.isPending}>
						{update.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null} Create
					</Button>
				</div>
			</div>
		</div>
	)
}

/** Button (T-Box only) that opens the create-entity dialog. */
export function NewEntityButton() {
	const [open, setOpen] = useState(false)
	const profile = useProfile()
	const override = useModeStore((s) => s.override)
	// Show in T-Box / mixed / empty datasets — not in a pure A-Box (instance data) view.
	const mode = effectiveMode(profile.data?.mode, override)
	if (mode === 'abox') return null

	return (
		<>
			<Button variant="outline" size="sm" className="w-full" onClick={() => setOpen(true)}>
				<Plus className="size-3.5" /> New entity
			</Button>
			{open && <Dialog onClose={() => setOpen(false)} />}
		</>
	)
}

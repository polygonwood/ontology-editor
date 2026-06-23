import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AggEdge } from '@/components/graph/elements'
import { parseNTriples } from '@/lib/rdf/parse'
import { localName, mergePrefixes, shorten } from '@/lib/rdf/prefixes'
import {
	buildAggregateQuery,
	buildEntityQuery,
	buildLabelLookup,
	buildPropertyUsageQuery,
	buildViewConstruct,
} from '@/lib/sparql/builders'
import type {
	EntityDetail,
	EntityField,
	GraphTriple,
	OntologyView,
	SparqlSelectResult,
} from '@/types/ontology'
import { api } from './client'

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const LABEL_PREDS = [
	'http://www.w3.org/2000/01/rdf-schema#label',
	'http://www.w3.org/2004/02/skos/core#prefLabel',
]

export const qk = {
	health: ['health'] as const,
	datasets: ['datasets'] as const,
	view: (view: OntologyView) => ['view', view] as const,
	select: (query: string) => ['select', query] as const,
	entity: (iri: string) => ['entity', iri] as const,
	validation: (iri: string | null) => ['validation', iri] as const,
}

export function useHealth() {
	return useQuery({ queryKey: qk.health, queryFn: api.health })
}

export function useDatasets() {
	return useQuery({ queryKey: qk.datasets, queryFn: api.datasets })
}

/** Detected T-Box/A-Box profile of the connected dataset + classes with instance counts. */
export function useProfile() {
	return useQuery({ queryKey: ['profile'], queryFn: api.profile })
}

/** Class-level aggregation edges (class→predicate→class with counts) for the overview. */
export function useAggregate(enabled: boolean) {
	return useQuery({
		queryKey: ['aggregate'],
		enabled,
		queryFn: async (): Promise<AggEdge[]> => {
			const res = await api.select(buildAggregateQuery())
			return res.results.bindings.map((b) => ({
				sourceClass: b.sc?.value ?? '',
				predicate: b.p?.value ?? '',
				targetClass: b.tc?.value ?? '',
				count: Number(b.n?.value ?? 0),
			}))
		},
	})
}

/** Switch the active named graph (or '' for the default graph), then refetch everything. */
export function useSetGraph() {
	const qc = useQueryClient()
	return useMutation({
		mutationFn: (graph: string) => api.saveSettings({ graph }),
		onSuccess: () => qc.invalidateQueries(),
	})
}

/** Fetch the subgraph for a view as parsed triples. */
export function useViewGraph(view: OntologyView, enabled = true) {
	return useQuery({
		queryKey: qk.view(view),
		enabled,
		queryFn: async (): Promise<GraphTriple[]> => {
			const { ntriples } = await api.construct(buildViewConstruct(view))
			return parseNTriples(ntriples)
		},
	})
}

function mapEntity(iri: string, res: SparqlSelectResult): EntityDetail {
	const types: string[] = []
	const properties: EntityField[] = []
	const relations: EntityField[] = []
	const incoming: EntityField[] = []
	let label: string | undefined

	for (const b of res.results.bindings) {
		const dir = b.dir?.value
		const p = b.p?.value
		const o = b.o
		if (!p || !o) continue
		const field: EntityField = {
			predicate: p,
			predicateLabel: b.plabel?.value ?? shorten(p),
			value: o.value,
			isLiteral: o.type === 'literal' || o.type === 'typed-literal',
			derived: b.derived?.value === 'true',
			datatype: o.datatype,
			lang: o['xml:lang'],
		}
		if (dir === 'in') {
			incoming.push(field)
			continue
		}
		if (p === RDF_TYPE) {
			types.push(o.value)
			continue
		}
		if (LABEL_PREDS.includes(p) && !label) label = o.value
		if (field.isLiteral) properties.push(field)
		else relations.push(field)
	}

	return { iri, label: label ?? localName(iri), types, properties, relations, incoming }
}

export function useEntity(iri: string | null) {
	return useQuery({
		queryKey: qk.entity(iri ?? ''),
		enabled: Boolean(iri),
		queryFn: async (): Promise<EntityDetail> => {
			const res = await api.select(buildEntityQuery(iri as string))
			return mapEntity(iri as string, res)
		},
	})
}

export interface ClassUsage {
	cls: string
	via: ('domain' | 'shacl' | 'uses' | 'instance')[]
}

/** Classes that use the selected property (empty for non-property entities). */
export function usePropertyUsage(iri: string | null) {
	return useQuery({
		queryKey: ['usage', iri ?? ''],
		enabled: Boolean(iri),
		queryFn: async (): Promise<ClassUsage[]> => {
			const res = await api.select(buildPropertyUsageQuery(iri as string))
			const byClass = new Map<string, Set<string>>()
			for (const b of res.results.bindings) {
				const cls = b.cls?.value
				const via = b.via?.value
				if (!cls || !via) continue
				if (!byClass.has(cls)) byClass.set(cls, new Set())
				byClass.get(cls)?.add(via)
			}
			return [...byClass.entries()].map(([cls, vias]) => ({
				cls,
				via: [...vias] as ClassUsage['via'],
			}))
		},
	})
}

export function useValidation(iri: string | null) {
	return useQuery({
		queryKey: qk.validation(iri),
		enabled: Boolean(iri),
		queryFn: () => api.validate(iri as string),
	})
}

/**
 * Backfill labels for nodes whose rdfs:label/skos:prefLabel lives in a different graph than their
 * edges (so a graph-scoped view still shows the human label). Queries unscoped across all graphs.
 * Returns an IRI → label map.
 */
export function useNodeLabels(iris: string[]) {
	const key = [...iris].sort().join('|')
	return useQuery({
		queryKey: ['node-labels', key],
		enabled: iris.length > 0,
		queryFn: async (): Promise<Record<string, string>> => {
			const res = await api.select(buildLabelLookup(iris), false)
			const m: Record<string, string> = {}
			for (const b of res.results.bindings) {
				const s = b.s?.value
				const l = b.label?.value
				if (s && l && !m[s]) m[s] = l
			}
			return m
		},
	})
}

/** Run an arbitrary SELECT (introspection queries for the view builder). */
export function useSelect(query: string, enabled = true) {
	return useQuery<SparqlSelectResult>({
		queryKey: qk.select(query),
		enabled,
		queryFn: () => api.select(query),
	})
}

export function useUpload() {
	const qc = useQueryClient()
	return useMutation({
		mutationFn: api.upload,
		onSuccess: (res) => {
			mergePrefixes(res.prefixes)
			qc.invalidateQueries({ queryKey: qk.datasets })
			qc.invalidateQueries({ queryKey: ['profile'] })
			qc.invalidateQueries({ queryKey: ['view'] })
			qc.invalidateQueries({ queryKey: ['select'] })
			qc.invalidateQueries({ queryKey: ['aggregate'] })
		},
	})
}

/** Apply a SPARQL UPDATE, then invalidate graph + dataset queries. */
export function useUpdate() {
	const qc = useQueryClient()
	return useMutation({
		mutationFn: (update: string) => api.update(update),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: ['view'] })
			qc.invalidateQueries({ queryKey: ['entity'] })
			qc.invalidateQueries({ queryKey: ['validation'] })
			qc.invalidateQueries({ queryKey: ['usage'] })
			qc.invalidateQueries({ queryKey: ['aggregate'] })
			qc.invalidateQueries({ queryKey: qk.datasets })
		},
	})
}

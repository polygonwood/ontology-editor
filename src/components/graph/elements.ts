import type { ElementDefinition } from 'cytoscape'
import { colorFor, localName, namespaceOf, prefixOf, shorten } from '@/lib/rdf/prefixes'
import { META_TYPES } from '@/lib/rdf/profile'
import type { GraphTriple } from '@/types/ontology'

const META_SET = new Set<string>(META_TYPES)

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label'
const SKOS_LABEL = 'http://www.w3.org/2004/02/skos/core#prefLabel'
const OWL_UNION = 'http://www.w3.org/2002/07/owl#unionOf'
const OWL_INTERSECTION = 'http://www.w3.org/2002/07/owl#intersectionOf'
const RDF_FIRST = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#first'
const RDF_REST = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#rest'
const RDF_NIL = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#nil'
const PLUMBING = new Set([OWL_UNION, OWL_INTERSECTION, RDF_FIRST, RDF_REST])

type CyElement = ElementDefinition

export interface BuildOptions {
	/** Render raw (non-list) blank nodes. union/intersection lists are always collapsed. */
	showBlankNodes?: boolean
	/**
	 * De-clutter a T-Box: drop rdf:type edges and the OWL meta-class nodes (owl:Class,
	 * owl:ObjectProperty, …). The type is still recorded on the subject so its coloring is unchanged.
	 */
	hideSchema?: boolean
}

/**
 * Map CONSTRUCT triples to Cytoscape elements.
 * - IRI objects become edges (label = predicate local name).
 * - owl:unionOf / owl:intersectionOf blank nodes are collapsed: the predicate edge is drawn
 *   directly to each list member, and the container + rdf:first/rest cells are hidden.
 * - Other blank nodes are hidden unless `showBlankNodes` is set.
 * - rdf:type colors the node; rdfs:label / skos:prefLabel become the node label.
 */
export function buildElements(triples: GraphTriple[], opts: BuildOptions = {}): CyElement[] {
	const { showBlankNodes = false, hideSchema = false } = opts

	// Index triples by subject for list traversal.
	const bySubject = new Map<string, GraphTriple[]>()
	for (const t of triples) {
		const arr = bySubject.get(t.subject)
		if (arr) arr.push(t)
		else bySubject.set(t.subject, [t])
	}

	// Resolve a union/intersection container blank node to its member IRIs (walks rdf:first/rest).
	const listMembers = (bnode: string): string[] | null => {
		const head = bySubject
			.get(bnode)
			?.find((t) => t.predicate === OWL_UNION || t.predicate === OWL_INTERSECTION)?.object
		if (!head) return null
		const out: string[] = []
		const seen = new Set<string>()
		let cur: string | undefined = head
		while (cur && cur !== RDF_NIL && !seen.has(cur)) {
			seen.add(cur)
			const cell: GraphTriple[] = bySubject.get(cur) ?? []
			const first = cell.find((t) => t.predicate === RDF_FIRST)?.object
			if (first) out.push(first)
			cur = cell.find((t) => t.predicate === RDF_REST)?.object
		}
		return out
	}

	// Structural blank nodes (union/intersection containers + their list cells) are always hidden.
	const structural = new Set<string>()
	for (const [subj, ts] of bySubject) {
		if (!ts.some((t) => t.predicate === OWL_UNION || t.predicate === OWL_INTERSECTION)) continue
		structural.add(subj)
		let cur = ts.find((t) => t.predicate === OWL_UNION || t.predicate === OWL_INTERSECTION)?.object
		const seen = new Set<string>()
		while (cur && cur !== RDF_NIL && !seen.has(cur)) {
			seen.add(cur)
			structural.add(cur)
			cur = bySubject.get(cur)?.find((t) => t.predicate === RDF_REST)?.object
		}
	}

	const hidden = (id: string, blank: boolean) => structural.has(id) || (blank && !showBlankNodes)

	const nodes = new Map<string, { label?: string; types: string[]; ns: string }>()
	const edges: CyElement[] = []
	const ensureNode = (iri: string) => {
		let n = nodes.get(iri)
		if (!n) {
			n = { types: [], ns: namespaceOf(iri) }
			nodes.set(iri, n)
		}
		return n
	}
	const addEdge = (s: string, p: string, o: string, derived: boolean) =>
		edges.push({
			data: {
				id: `${s}|${p}|${o}${derived ? '|d' : ''}`,
				source: s,
				target: o,
				label: shorten(p),
				predicate: p,
				derived,
			},
		})

	for (const t of triples) {
		if (PLUMBING.has(t.predicate)) continue // hide unionOf/first/rest plumbing
		if (hidden(t.subject, t.subjectBlank)) continue

		const subj = ensureNode(t.subject)
		if (t.objectIsLiteral) {
			if (t.predicate === RDFS_LABEL || t.predicate === SKOS_LABEL) {
				if (!subj.label) subj.label = t.object
			}
			continue
		}

		// Collapse a union/intersection container object into direct edges to its members.
		if (t.objectBlank && structural.has(t.object)) {
			for (const m of listMembers(t.object) ?? []) {
				ensureNode(m)
				addEdge(t.subject, t.predicate, m, true)
			}
			continue
		}
		if (hidden(t.object, t.objectBlank)) continue

		if (t.predicate === RDF_TYPE) {
			if (!subj.types.includes(t.object)) subj.types.push(t.object)
			// keep the type for coloring, but drop the (obvious) rdf:type edge + meta-class node
			if (hideSchema) continue
		}
		// drop edges pointing at OWL meta-classes (owl:Class, owl:ObjectProperty, …)
		if (hideSchema && META_SET.has(t.object)) continue
		ensureNode(t.object)
		addEdge(t.subject, t.predicate, t.object, false)
	}

	// Color by the node's own class (owl:Class vs owl:ObjectProperty vs …), falling back to namespace.
	// `labeled` records whether a real rdfs:label/skos:prefLabel was found (vs the local-name fallback),
	// so the caller can backfill labels that live in a different graph than the node's edges.
	const nodeEls: CyElement[] = [...nodes.entries()].map(([iri, n]) => ({
		data: {
			id: iri,
			label: n.label ?? localName(iri),
			labeled: Boolean(n.label),
			iri,
			prefix: prefixOf(iri),
			types: n.types,
			typeLabel: n.types[0] ? localName(n.types[0]) : '',
			color: colorFor(n.types[0] ?? n.ns),
		},
	}))

	return [...nodeEls, ...edges]
}

/** A class-to-class relationship aggregated across instances. */
export interface AggEdge {
	sourceClass: string
	predicate: string
	targetClass: string
	count: number
}

/**
 * Build a class-level overview: one node per class (sized by instance count, colored per class),
 * one edge per (sourceClass, predicate, targetClass) sized by how many instance relations it covers.
 */
export function buildAggregateElements(
	edges: AggEdge[],
	classCounts: { iri: string; label?: string; instances: number }[],
): CyElement[] {
	const counts = new Map(classCounts.map((c) => [c.iri, c]))
	const nodeIds = new Set<string>(classCounts.map((c) => c.iri))
	for (const e of edges) {
		nodeIds.add(e.sourceClass)
		nodeIds.add(e.targetClass)
	}
	const nodeEls: CyElement[] = [...nodeIds].map((iri) => {
		const c = counts.get(iri)
		const instances = c?.instances ?? 0
		const name = c?.label ?? localName(iri)
		return {
			data: {
				id: iri,
				iri,
				agg: true,
				instances,
				label: instances ? `${name} (${instances})` : name,
				color: colorFor(iri),
				size: Math.min(90, 18 + Math.sqrt(instances) * 3),
			},
		}
	})
	const edgeEls: CyElement[] = edges.map((e) => ({
		data: {
			id: `${e.sourceClass}|${e.predicate}|${e.targetClass}`,
			source: e.sourceClass,
			target: e.targetClass,
			predicate: e.predicate,
			label: `${shorten(e.predicate)} ·${e.count}`,
			weight: e.count,
			agg: true,
		},
	}))
	return [...nodeEls, ...edgeEls]
}

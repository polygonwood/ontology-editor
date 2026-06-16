import type { ElementDefinition } from 'cytoscape'
import { colorFor, localName, namespaceOf, prefixOf, shorten } from '@/lib/rdf/prefixes'
import type { GraphTriple } from '@/types/ontology'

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
	const { showBlankNodes = false } = opts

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

		if (t.predicate === RDF_TYPE && !nodes.get(t.subject)?.types.includes(t.object)) {
			subj.types.push(t.object)
		}
		ensureNode(t.object)
		addEdge(t.subject, t.predicate, t.object, false)
	}

	// Color by the node's own class (owl:Class vs owl:ObjectProperty vs …), falling back to namespace.
	const nodeEls: CyElement[] = [...nodes.entries()].map(([iri, n]) => ({
		data: {
			id: iri,
			label: n.label ?? localName(iri),
			iri,
			prefix: prefixOf(iri),
			types: n.types,
			typeLabel: n.types[0] ? localName(n.types[0]) : '',
			color: colorFor(n.types[0] ?? n.ns),
		},
	}))

	return [...nodeEls, ...edges]
}

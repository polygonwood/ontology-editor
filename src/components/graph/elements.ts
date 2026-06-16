import type { ElementDefinition } from 'cytoscape'
import { colorFor, localName, namespaceOf, prefixOf, shorten } from '@/lib/rdf/prefixes'
import type { GraphTriple } from '@/types/ontology'

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label'
const SKOS_LABEL = 'http://www.w3.org/2004/02/skos/core#prefLabel'

type CyElement = ElementDefinition

/**
 * Map CONSTRUCT triples to Cytoscape elements.
 * - IRI objects become edges (label = predicate local name).
 * - rdf:type adds the class to the node's types and colors the node.
 * - rdfs:label / skos:prefLabel literals become the node label.
 * - other literals are not rendered on the canvas (shown in the editor).
 */
export function buildElements(triples: GraphTriple[]): CyElement[] {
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

	for (const t of triples) {
		const subj = ensureNode(t.subject)
		if (t.objectIsLiteral) {
			if (t.predicate === RDFS_LABEL || t.predicate === SKOS_LABEL) {
				if (!subj.label) subj.label = t.object
			}
			continue
		}
		// object is an IRI
		if (t.predicate === RDF_TYPE) {
			if (!subj.types.includes(t.object)) subj.types.push(t.object)
			ensureNode(t.object)
		}
		ensureNode(t.object)
		edges.push({
			data: {
				id: `${t.subject}|${t.predicate}|${t.object}`,
				source: t.subject,
				target: t.object,
				label: shorten(t.predicate),
				predicate: t.predicate,
			},
		})
	}

	const nodeEls: CyElement[] = [...nodes.entries()].map(([iri, n]) => {
		const colorKey = n.types[0] ? namespaceOf(n.types[0]) : n.ns
		return {
			data: {
				id: iri,
				label: n.label ?? localName(iri),
				iri,
				prefix: prefixOf(iri),
				types: n.types,
				color: colorFor(colorKey),
			},
		}
	})

	return [...nodeEls, ...edges]
}

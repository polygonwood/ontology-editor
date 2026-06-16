/** Shared types between the BFF and the frontend. */

/** A SPARQL JSON-results term (subset of the W3C SPARQL 1.1 JSON format). */
export interface SparqlTerm {
	type: 'uri' | 'literal' | 'bnode' | 'typed-literal'
	value: string
	'xml:lang'?: string
	datatype?: string
}

export type SparqlBinding = Record<string, SparqlTerm>

export interface SparqlSelectResult {
	head: { vars: string[] }
	results: { bindings: SparqlBinding[] }
}

/** A node-link triple used to build the Cytoscape graph (CONSTRUCT output). */
export interface GraphTriple {
	subject: string
	predicate: string
	object: string
	/** true when object is a literal (rendered as a property, not an edge). */
	objectIsLiteral: boolean
	subjectBlank: boolean
	objectBlank: boolean
	datatype?: string
	lang?: string
}

export interface DatasetStats {
	dataset: string
	triples: number
	graphs: { graph: string; triples: number }[]
}

/** A single property (literal) or relation (IRI object) of an entity. */
export interface EntityField {
	predicate: string
	predicateLabel: string
	value: string
	isLiteral: boolean
	/** true when synthesized by expanding a union/intersection list — not a directly stored triple. */
	derived?: boolean
	datatype?: string
	lang?: string
}

export interface EntityDetail {
	iri: string
	label?: string
	types: string[]
	properties: EntityField[]
	relations: EntityField[]
	/** relations pointing *to* this entity. */
	incoming: EntityField[]
}

/** SHACL validation result surfaced in the editor. */
export interface ShaclResult {
	focusNode: string
	path?: string
	message: string
	severity: 'Violation' | 'Warning' | 'Info'
}

/** The filter that defines a graph "view". Compiles to a SPARQL CONSTRUCT. */
export interface OntologyView {
	id: string
	name: string
	/** restrict to subjects whose IRI starts with one of these prefix IRIs. */
	prefixes: string[]
	/** restrict to instances of these rdf:type / rdfs:Class IRIs. */
	classes: string[]
	/** restrict to subjects that use these predicates. */
	properties: string[]
	/** predicates the relation filter operates on. */
	relations: string[]
	/**
	 * How `relations` is applied:
	 *  - 'has'    → keep subjects that USE at least one of these predicates (default).
	 *  - 'hasNot' → keep subjects that have NONE of these predicates (FILTER NOT EXISTS).
	 *  - 'hard'   → draw ONLY these predicate edges (edge-level), keeping node labels/types.
	 */
	relationMode: 'has' | 'hasNot' | 'hard'
	/** free-text match against rdfs:label / skos:prefLabel. */
	text: string
	/** cap on triples returned (guards d3fend-scale graphs). */
	limit: number
}

export interface PrefixMap {
	[prefix: string]: string
}

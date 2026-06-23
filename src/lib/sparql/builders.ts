import { META_TYPES } from '@/lib/rdf/profile'
import type { OntologyView } from '@/types/ontology'

/** Wrap an IRI as `<iri>`, rejecting characters that would break out of the literal. */
export function iri(value: string): string {
	if (/[\s<>"{}|\\^`]/.test(value)) throw new Error(`Unsafe IRI: ${value}`)
	return `<${value}>`
}

/** Escape a string literal per SPARQL/Turtle rules. */
export function str(value: string): string {
	const escaped = value
		.replace(/\\/g, '\\\\')
		.replace(/"/g, '\\"')
		.replace(/\n/g, '\\n')
		.replace(/\r/g, '\\r')
		.replace(/\t/g, '\\t')
	return `"${escaped}"`
}

/** Render a typed/lang literal for INSERT. */
export function literal(value: string, datatype?: string, lang?: string): string {
	if (lang) return `${str(value)}@${lang}`
	if (datatype && datatype !== 'http://www.w3.org/2001/XMLSchema#string') {
		return `${str(value)}^^${iri(datatype)}`
	}
	return str(value)
}

const RDF_TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
const LABEL_PREDS = [
	'http://www.w3.org/2000/01/rdf-schema#label',
	'http://www.w3.org/2004/02/skos/core#prefLabel',
]

/**
 * Compile an OntologyView filter into a CONSTRUCT that returns the matching subgraph.
 * Filters are ANDed. An empty view returns everything (up to limit).
 */
export function buildViewConstruct(view: OntologyView): string {
	const where: string[] = ['?s ?p ?o .']
	const filters: string[] = []

	if (view.classes.length) {
		const values = view.classes.map(iri).join(', ')
		where.push(`?s ${RDF_TYPE} ?__cls .`)
		filters.push(`?__cls IN (${values})`)
	}
	if (view.properties.length) {
		// subject must use at least one of these predicates
		const union = view.properties.map((p) => `{ ?s ${iri(p)} ?__pv }`).join(' UNION ')
		where.push(union)
	}
	const relations = view.relations ?? []
	const mode = view.relationMode ?? 'has'
	const relValues = relations.map(iri).join(', ')
	// 'has' and 'hasNot' constrain which SUBJECTS are selected.
	if (relations.length && mode === 'has') {
		filters.push(`?p IN (${relValues})`)
	}
	if (relations.length && mode === 'hasNot') {
		where.push(`FILTER NOT EXISTS { ?s ?__np ?__no . FILTER(?__np IN (${relValues})) }`)
	}

	if (view.prefixes.length) {
		const clause = view.prefixes.map((ns) => `STRSTARTS(STR(?s), ${str(ns)})`).join(' || ')
		filters.push(`(${clause})`)
	}
	if (view.text.trim()) {
		const needle = view.text.trim().toLowerCase()
		const labelUnion = LABEL_PREDS.map((p) => `{ ?s ${iri(p)} ?__lbl }`).join(' UNION ')
		where.push(labelUnion)
		filters.push(`CONTAINS(LCASE(STR(?__lbl)), ${str(needle)})`)
	}

	const filterClause = filters.length ? `FILTER (${filters.join(' && ')})` : ''
	const limit = Math.max(1, Math.min(view.limit || 500, 20000))
	const inner = `{ SELECT DISTINCT ?s WHERE { ${where.join(' ')} ${filterClause} } LIMIT ${limit} }`

	// 'hard' mode draws ONLY the selected predicate edges, decorating endpoints with
	// rdf:type + rdfs:label so nodes keep their coloring and names.
	if (relations.length && mode === 'hard') {
		const L = '<http://www.w3.org/2000/01/rdf-schema#label>'
		return [
			`CONSTRUCT { ?s ?p ?o . ?s ${RDF_TYPE} ?__st . ?s ${L} ?__sl . ?o ${RDF_TYPE} ?__ot . ?o ${L} ?__ol }`,
			'WHERE {',
			`  ${inner}`,
			`  ?s ?p ?o . FILTER(?p IN (${relValues}))`,
			`  OPTIONAL { ?s ${RDF_TYPE} ?__st } OPTIONAL { ?s ${L} ?__sl }`,
			`  OPTIONAL { ?o ${RDF_TYPE} ?__ot } OPTIONAL { ?o ${L} ?__ol }`,
			'}',
		].join('\n')
	}

	// Also fetch the label of each object/endpoint node, so a related node renders by its
	// rdfs:label / skos:prefLabel instead of its IRI (subjects already carry their own labels).
	const L1 = '<http://www.w3.org/2000/01/rdf-schema#label>'
	const L2 = '<http://www.w3.org/2004/02/skos/core#prefLabel>'
	return [
		`CONSTRUCT { ?s ?p ?o . ?o ${L1} ?__ol . ?o ${L2} ?__op }`,
		'WHERE {',
		`  ${inner}`,
		'  ?s ?p ?o .',
		`  OPTIONAL { ?o ${L1} ?__ol }`,
		`  OPTIONAL { ?o ${L2} ?__op }`,
		'}',
	].join('\n')
}

/**
 * Class-level aggregation: how often instances of one class relate to instances of another, by
 * predicate. Powers the "overview" of a large A-Box (one node per class, edges = relation volume).
 */
export function buildAggregateQuery(): string {
	const meta = META_TYPES.map(iri).join(', ')
	const TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
	return `SELECT ?sc ?p ?tc (COUNT(*) AS ?n) WHERE {
  ?s ?p ?o . FILTER(isIRI(?o) && ?p != ${TYPE})
  ?s ${TYPE} ?sc . FILTER(?sc NOT IN (${meta}))
  ?o ${TYPE} ?tc . FILTER(?tc NOT IN (${meta}))
} GROUP BY ?sc ?p ?tc ORDER BY DESC(?n) LIMIT 500`
}

/** All classes that have at least one instance, with a label and instance count. */
export const QUERY_CLASSES = `SELECT ?cls (SAMPLE(?l) AS ?label) (COUNT(?s) AS ?count)
WHERE {
  ?s a ?cls .
  OPTIONAL { ?cls <http://www.w3.org/2000/01/rdf-schema#label> ?l }
}
GROUP BY ?cls ORDER BY DESC(?count) LIMIT 500`

/**
 * Look up rdfs:label / skos:prefLabel for specific IRIs across the default graph AND all named graphs.
 * Used to backfill labels for nodes whose label lives in a different graph than their edges (so a
 * scoped view can still show the human label). Run unscoped.
 */
export function buildLabelLookup(iris: string[]): string {
	const values = iris.map(iri).join(' ')
	const L = '<http://www.w3.org/2000/01/rdf-schema#label>'
	const P = '<http://www.w3.org/2004/02/skos/core#prefLabel>'
	return `SELECT ?s ?label WHERE {
  VALUES ?s { ${values} }
  { { ?s ${L} ?label } UNION { ?s ${P} ?label } }
  UNION { GRAPH ?g { { ?s ${L} ?label } UNION { ?s ${P} ?label } } }
} LIMIT 5000`
}

/** All predicates in use, with usage count. */
export const QUERY_PREDICATES = `SELECT ?p (COUNT(*) AS ?count)
WHERE { ?s ?p ?o }
GROUP BY ?p ORDER BY DESC(?count) LIMIT 500`

/**
 * Named classes in the dataset, for the relation-target picker: explicit owl:Class / rdfs:Class
 * definitions (T-Box) plus any type actually used by instances (A-Box), minus vocabulary meta-classes.
 */
export const QUERY_CLASS_LIST = `SELECT DISTINCT ?cls (SAMPLE(?l) AS ?label) WHERE {
  { ?cls a <http://www.w3.org/2002/07/owl#Class> }
  UNION { ?cls a <http://www.w3.org/2000/01/rdf-schema#Class> }
  UNION { [] a ?cls }
  FILTER(isIRI(?cls) && ?cls NOT IN (${META_TYPES.map(iri).join(', ')}))
  OPTIONAL { ?cls <http://www.w3.org/2000/01/rdf-schema#label> ?l }
} GROUP BY ?cls ORDER BY ?cls LIMIT 1000`

/** Subject namespaces in the current dataset, most-used first (for the prefix filter + IRI picker). */
export const QUERY_NAMESPACES = `SELECT ?ns (COUNT(*) AS ?count) WHERE {
  ?s ?p ?o .
  FILTER(!isBlank(?s))
  BIND(REPLACE(STR(?s), "(#|/)[^#/]*$", "$1") AS ?ns)
} GROUP BY ?ns ORDER BY DESC(?count) LIMIT 500`

/**
 * Which classes use a given property, via four signals:
 *  - 'domain'   → the property declares the class in rdfs:domain
 *  - 'shacl'    → a SHACL NodeShape (sh:targetClass) has a property shape with sh:path = the property
 *  - 'uses'     → a class entity itself carries the property (e.g. an annotation on a class definition)
 *  - 'instance' → an individual of the class uses the property (meta-classes excluded)
 * Returns nothing for non-property entities, so it's safe to run for any selection.
 */
export function buildPropertyUsageQuery(prop: string): string {
	const p = iri(prop)
	const TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
	const SH = (t: string) => `<http://www.w3.org/ns/shacl#${t}>`
	const CLASS_TYPES =
		'<http://www.w3.org/2002/07/owl#Class> <http://www.w3.org/2000/01/rdf-schema#Class>'
	// rdf:type values that are vocabulary meta-classes, not domain classes — excluded from 'instance'.
	const META = [
		'http://www.w3.org/2002/07/owl#Class',
		'http://www.w3.org/2000/01/rdf-schema#Class',
		'http://www.w3.org/2002/07/owl#ObjectProperty',
		'http://www.w3.org/2002/07/owl#DatatypeProperty',
		'http://www.w3.org/2002/07/owl#AnnotationProperty',
		'http://www.w3.org/1999/02/22-rdf-syntax-ns#Property',
	]
		.map(iri)
		.join(', ')
	const UNION_PATH =
		'(<http://www.w3.org/2002/07/owl#unionOf>|<http://www.w3.org/2002/07/owl#intersectionOf>)' +
		'/<http://www.w3.org/1999/02/22-rdf-syntax-ns#rest>*' +
		'/<http://www.w3.org/1999/02/22-rdf-syntax-ns#first>'
	return `SELECT DISTINCT ?cls ?via WHERE {
  {
    ${p} <http://www.w3.org/2000/01/rdf-schema#domain> ?d .
    OPTIONAL { ?d ${UNION_PATH} ?m }
    BIND(COALESCE(?m, ?d) AS ?cls)
    FILTER(!isBlank(?cls))
    BIND("domain" AS ?via)
  } UNION {
    GRAPH ?g {
      ?ns ${SH('property')} ?ps ; ${SH('targetClass')} ?cls .
      ?ps ${SH('path')} ${p} .
    }
    BIND("shacl" AS ?via)
  } UNION {
    ?cls ${p} ?o ; ${TYPE} ?cm .
    VALUES ?cm { ${CLASS_TYPES} }
    BIND("uses" AS ?via)
  } UNION {
    ?i ${p} ?o2 ; ${TYPE} ?cls .
    FILTER(?cls NOT IN (${META}))
    BIND("instance" AS ?via)
  }
} LIMIT 500`
}

/**
 * All triples for an entity: outgoing (?dir="out") and incoming (?dir="in"),
 * with an optional predicate label.
 */
export function buildEntityQuery(entity: string): string {
	const e = iri(entity)
	const LABEL = '<http://www.w3.org/2000/01/rdf-schema#label>'
	const UNION =
		'(<http://www.w3.org/2002/07/owl#unionOf>|<http://www.w3.org/2002/07/owl#intersectionOf>)' +
		'/<http://www.w3.org/1999/02/22-rdf-syntax-ns#rest>*' +
		'/<http://www.w3.org/1999/02/22-rdf-syntax-ns#first>'
	// Outgoing: expand owl:unionOf/intersectionOf blank-node objects to their members (?derived=true),
	// and drop any bare blank-node objects so the editor never shows opaque "_:b0" rows.
	return `SELECT ?dir ?p ?o ?plabel ?derived WHERE {
  {
    BIND("out" AS ?dir)
    ${e} ?p ?oRaw .
    OPTIONAL { ?oRaw ${UNION} ?m }
    BIND(COALESCE(?m, ?oRaw) AS ?o)
    BIND(BOUND(?m) AS ?derived)
    FILTER(!isBlank(?o))
    OPTIONAL { ?p ${LABEL} ?plabel }
  } UNION {
    BIND("in" AS ?dir)
    ?o ?p ${e} .
    BIND(false AS ?derived)
    FILTER(!isBlank(?o))
    OPTIONAL { ?p ${LABEL} ?plabel }
  }
} LIMIT 2000`
}

// --- write builders (ADR-004; always entity-scoped, sparql-safety rule) ---

/** Add a single triple. */
export function buildInsert(subject: string, predicate: string, object: string): string {
	return `INSERT DATA { ${iri(subject)} ${iri(predicate)} ${object} . }`
}

/** Add a literal property (datatype/lang preserved). */
export function buildInsertLiteral(
	subject: string,
	predicate: string,
	value: string,
	datatype?: string,
	lang?: string,
): string {
	return buildInsert(subject, predicate, literal(value, datatype, lang))
}

/** Add a relation to an IRI object. */
export function buildInsertRelation(subject: string, predicate: string, object: string): string {
	return buildInsert(subject, predicate, iri(object))
}

/** Remove one exact triple (literal value). */
export function buildDeleteLiteral(
	subject: string,
	predicate: string,
	value: string,
	datatype?: string,
	lang?: string,
): string {
	return `DELETE DATA { ${iri(subject)} ${iri(predicate)} ${literal(value, datatype, lang)} . }`
}

/** Remove one exact relation triple. */
export function buildDeleteRelation(subject: string, predicate: string, object: string): string {
	return `DELETE DATA { ${iri(subject)} ${iri(predicate)} ${iri(object)} . }`
}

/**
 * Remove an entity entirely: every triple where it is the subject AND every reference to it.
 * Uses the DELETE…WHERE *Modify* form (one operation) so it stays valid when the server scopes it to
 * a named graph with `WITH <graph>` — the `DELETE WHERE { }` shortcut does not allow `WITH`.
 */
export function buildDeleteEntity(entity: string): string {
	const e = iri(entity)
	return `DELETE { ${e} ?p ?o . ?__s ?__q ${e} } WHERE { { ${e} ?p ?o } UNION { ?__s ?__q ${e} } }`
}

/** Replace a literal value for (subject, predicate): delete the old, insert the new. */
export function buildReplaceLiteral(
	subject: string,
	predicate: string,
	oldValue: string,
	newValue: string,
	datatype?: string,
	lang?: string,
): string {
	const s = iri(subject)
	const p = iri(predicate)
	return `DELETE { ${s} ${p} ${literal(oldValue, datatype, lang)} }
INSERT { ${s} ${p} ${literal(newValue, datatype, lang)} }
WHERE  { ${s} ${p} ${literal(oldValue, datatype, lang)} }`
}

/** rdf:type values that are properties (vs classes) — picks subPropertyOf over subClassOf for a parent. */
const PROPERTY_TYPES = new Set([
	'http://www.w3.org/2002/07/owl#ObjectProperty',
	'http://www.w3.org/2002/07/owl#DatatypeProperty',
	'http://www.w3.org/2002/07/owl#AnnotationProperty',
	'http://www.w3.org/1999/02/22-rdf-syntax-ns#Property',
])

/**
 * Create a new T-Box entity (class or property) with rdf:type + rdfs:label, and optionally an
 * rdfs:comment and a parent (rdfs:subClassOf for classes, rdfs:subPropertyOf for properties).
 * Emitted as a single `INSERT DATA` so the server can scope it to the active named graph.
 */
export function buildCreateEntity(
	entity: string,
	type: string,
	label: string,
	opts: { comment?: string; parent?: string } = {},
): string {
	const e = iri(entity)
	const TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
	const rdfs = (t: string) => `<http://www.w3.org/2000/01/rdf-schema#${t}>`
	const po = [`${TYPE} ${iri(type)}`, `${rdfs('label')} ${str(label)}`]
	const comment = opts.comment?.trim()
	if (comment) po.push(`${rdfs('comment')} ${str(comment)}`)
	const parent = opts.parent?.trim()
	if (parent) {
		po.push(
			`${PROPERTY_TYPES.has(type) ? rdfs('subPropertyOf') : rdfs('subClassOf')} ${iri(parent)}`,
		)
	}
	return `INSERT DATA {\n  ${e} ${po.join(' ;\n       ')} .\n}`
}

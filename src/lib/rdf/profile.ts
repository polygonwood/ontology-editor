/**
 * Whether a dataset holds the model (T-Box), the data (A-Box), both, or nothing.
 *  - tbox  → class/property definitions only (owl:Class, owl:ObjectProperty, …)
 *  - abox  → individuals typed by domain classes, with no schema present
 *  - mixed → both a schema and instances of it
 *  - empty → no triples
 */
export type ContentMode = 'tbox' | 'abox' | 'mixed' | 'empty'

export interface ClassCount {
	iri: string
	label?: string
	instances: number
}

export interface DatasetProfile {
	/** Detected content type. */
	mode: ContentMode
	/** Number of schema entities (owl:Class / *Property / rdfs:Class). */
	schemaCount: number
	/** Number of individuals typed by a domain class. */
	instanceCount: number
	/** Domain classes that actually have instances, with counts (for the A-Box class picker). */
	classes: ClassCount[]
}

/** Classify a dataset from its schema/instance counts. */
export function detectMode(schemaCount: number, instanceCount: number): ContentMode {
	if (schemaCount === 0 && instanceCount === 0) return 'empty'
	if (instanceCount === 0) return 'tbox'
	if (schemaCount === 0) return 'abox'
	return 'mixed'
}

const OWL = 'http://www.w3.org/2002/07/owl#'
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#'
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'

/** rdf:type values that denote schema/meta, never domain instances. */
export const META_TYPES = [
	`${OWL}Class`,
	`${RDFS}Class`,
	`${OWL}ObjectProperty`,
	`${OWL}DatatypeProperty`,
	`${OWL}AnnotationProperty`,
	`${RDF}Property`,
	`${OWL}NamedIndividual`,
	`${OWL}Ontology`,
	`${OWL}Restriction`,
	`${RDFS}Datatype`,
	// OWL property characteristics — these classify a property, they are not domain individuals
	`${OWL}FunctionalProperty`,
	`${OWL}InverseFunctionalProperty`,
	`${OWL}TransitiveProperty`,
	`${OWL}SymmetricProperty`,
	`${OWL}AsymmetricProperty`,
	`${OWL}ReflexiveProperty`,
	`${OWL}IrreflexiveProperty`,
	`${OWL}DeprecatedClass`,
	`${OWL}DeprecatedProperty`,
]
/** rdf:type values counted as "schema definitions". */
const SCHEMA_TYPES = [
	`${OWL}Class`,
	`${RDFS}Class`,
	`${OWL}ObjectProperty`,
	`${OWL}DatatypeProperty`,
	`${OWL}AnnotationProperty`,
	`${RDF}Property`,
]

const iris = (list: string[]) => list.map((i) => `<${i}>`).join(', ')

/** Count distinct schema entities (class/property definitions). */
export const SCHEMA_COUNT_QUERY = `SELECT (COUNT(DISTINCT ?s) AS ?c) WHERE {
  ?s a ?t . FILTER(?t IN (${iris(SCHEMA_TYPES)}))
}`

/** Count distinct individuals — subjects typed by a non-meta (domain) class. */
export const INSTANCE_COUNT_QUERY = `SELECT (COUNT(DISTINCT ?s) AS ?c) WHERE {
  ?s a ?t . FILTER(?t NOT IN (${iris(META_TYPES)}))
}`

/** Domain classes that have instances, with instance counts and a label (A-Box class picker). */
export const ABOX_CLASSES_QUERY = `SELECT ?cls (SAMPLE(?l) AS ?label) (COUNT(DISTINCT ?s) AS ?count) WHERE {
  ?s a ?cls . FILTER(?cls NOT IN (${iris(META_TYPES)}))
  OPTIONAL { ?cls <${RDFS}label> ?l }
} GROUP BY ?cls ORDER BY DESC(?count) LIMIT 500`

/** Assemble a profile from the three query results' scalar/rows. */
export function assembleProfile(
	schemaCount: number,
	instanceCount: number,
	classes: ClassCount[],
): DatasetProfile {
	return { mode: detectMode(schemaCount, instanceCount), schemaCount, instanceCount, classes }
}

import { tool } from 'ai'
import { z } from 'zod'
import { sparqlConstruct, sparqlSelect, sparqlUpdate } from './fuseki'
import { validateShacl } from './shacl'
import { guardUpdate } from './sparql'

// Local SPARQL escaping (server-self-contained; mirrors src/lib/sparql/builders.ts).
function escIri(value: string): string {
	if (/[\s<>"{}|\\^`]/.test(value)) throw new Error(`Unsafe IRI: ${value}`)
	return `<${value}>`
}
function escLit(value: string): string {
	return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`
}

const RDF_TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
const RDFS_LABEL = '<http://www.w3.org/2000/01/rdf-schema#label>'

/** Tracks IRIs touched this turn so the route can tell the client what to refresh. */
export interface MutationLog {
	mutated: boolean
	touched: Set<string>
}

export function buildTools(log: MutationLog) {
	const noteWrite = (...iris: string[]) => {
		log.mutated = true
		for (const i of iris) log.touched.add(i)
	}

	return {
		sparqlQuery: tool({
			description:
				'Run a read-only SPARQL SELECT against the ontology and return the JSON bindings. Use this to inspect the graph before making changes.',
			inputSchema: z.object({ query: z.string().describe('A SPARQL SELECT or ASK query.') }),
			execute: async ({ query }) => {
				const res = await sparqlSelect(query)
				const rows = res.results.bindings.slice(0, 50)
				return { vars: res.head.vars, rows, truncated: res.results.bindings.length > 50 }
			},
		}),

		sparqlUpdate: tool({
			description:
				'Apply a SPARQL UPDATE (INSERT/DELETE) to the ontology. Must be entity-scoped — never an unbounded DELETE. Prefer the higher-level tools when they fit.',
			inputSchema: z.object({ update: z.string().describe('A SPARQL UPDATE statement.') }),
			execute: async ({ update }) => {
				const guard = guardUpdate(update)
				if (!guard.ok) return { ok: false, error: guard.reason }
				await sparqlUpdate(update)
				noteWrite()
				return { ok: true }
			},
		}),

		createEntity: tool({
			description: 'Create a new entity with an rdf:type and an rdfs:label.',
			inputSchema: z.object({
				iri: z.string().describe('The new entity IRI.'),
				type: z.string().describe('The rdf:type class IRI.'),
				label: z.string().describe('A human-readable rdfs:label.'),
			}),
			execute: async ({ iri, type, label }) => {
				await sparqlUpdate(
					`INSERT DATA { ${escIri(iri)} ${RDF_TYPE} ${escIri(type)} ; ${RDFS_LABEL} ${escLit(label)} . }`,
				)
				noteWrite(iri)
				return { ok: true, iri }
			},
		}),

		setProperty: tool({
			description:
				'Set a literal property on an entity, replacing any existing values of that predicate.',
			inputSchema: z.object({
				iri: z.string(),
				predicate: z.string().describe('The predicate IRI (e.g. rdfs:label expanded to full IRI).'),
				value: z.string(),
			}),
			execute: async ({ iri, predicate, value }) => {
				const s = escIri(iri)
				const p = escIri(predicate)
				await sparqlUpdate(
					`DELETE { ${s} ${p} ?o } INSERT { ${s} ${p} ${escLit(value)} } WHERE { OPTIONAL { ${s} ${p} ?o } }`,
				)
				noteWrite(iri)
				return { ok: true }
			},
		}),

		addRelation: tool({
			description: 'Add a relation (object property) from one entity IRI to another.',
			inputSchema: z.object({ iri: z.string(), predicate: z.string(), target: z.string() }),
			execute: async ({ iri, predicate, target }) => {
				await sparqlUpdate(
					`INSERT DATA { ${escIri(iri)} ${escIri(predicate)} ${escIri(target)} . }`,
				)
				noteWrite(iri, target)
				return { ok: true }
			},
		}),

		validateShacl: tool({
			description: 'Validate an entity (or the whole graph) against the loaded SHACL shapes.',
			inputSchema: z.object({
				focusNode: z.string().optional().describe('Optional entity IRI to validate; omit for all.'),
			}),
			execute: async ({ focusNode }) => {
				const shapes = await sparqlConstruct(
					'CONSTRUCT { ?s ?p ?o } WHERE { GRAPH ?g { ?s ?p ?o } FILTER(STRENDS(STR(?g), "-shapes")) }',
				)
				if (!shapes.trim()) return { hasShapes: false, results: [] }
				const dataQuery = focusNode
					? `CONSTRUCT { ${escIri(focusNode)} ?p ?o . ?o a ?ot } WHERE { ${escIri(focusNode)} ?p ?o . OPTIONAL { ?o a ?ot } }`
					: 'CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o } LIMIT 20000'
				const data = await sparqlConstruct(dataQuery)
				let results = await validateShacl(shapes, data)
				if (focusNode) results = results.filter((r) => r.focusNode === focusNode)
				return { hasShapes: true, results }
			},
		}),
	}
}

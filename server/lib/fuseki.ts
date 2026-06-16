import type { SparqlSelectResult } from '../../src/types/ontology'
import { datasetEndpoint, fusekiAuthHeader, getConfig, readGraphParam, scopeUpdate } from './config'

export class FusekiError extends Error {
	constructor(
		message: string,
		public status: number,
	) {
		super(message)
		this.name = 'FusekiError'
	}
}

function assertConfigured() {
	if (!getConfig().password) {
		throw new FusekiError(
			'No Fuseki password set. Configure credentials in Settings (or .env).',
			503,
		)
	}
}

/** Run a SELECT/ASK query, returning SPARQL JSON results. */
export async function sparqlSelect(query: string): Promise<SparqlSelectResult> {
	assertConfigured()
	const res = await fetch(`${datasetEndpoint('sparql')}${readGraphParam()}`, {
		method: 'POST',
		headers: {
			Authorization: fusekiAuthHeader(),
			'Content-Type': 'application/sparql-query',
			Accept: 'application/sparql-results+json',
		},
		body: query,
	})
	if (!res.ok) throw new FusekiError(`SPARQL query failed: ${await res.text()}`, res.status)
	return (await res.json()) as SparqlSelectResult
}

/** Run a CONSTRUCT/DESCRIBE query, returning N-Triples text. */
export async function sparqlConstruct(query: string): Promise<string> {
	assertConfigured()
	const res = await fetch(`${datasetEndpoint('sparql')}${readGraphParam()}`, {
		method: 'POST',
		headers: {
			Authorization: fusekiAuthHeader(),
			'Content-Type': 'application/sparql-query',
			Accept: 'application/n-triples',
		},
		body: query,
	})
	if (!res.ok) throw new FusekiError(`SPARQL construct failed: ${await res.text()}`, res.status)
	return await res.text()
}

/** Run a SPARQL UPDATE (INSERT/DELETE/DROP), scoped to the configured graph if any. */
export async function sparqlUpdate(update: string): Promise<void> {
	assertConfigured()
	const res = await fetch(datasetEndpoint('update'), {
		method: 'POST',
		headers: {
			Authorization: fusekiAuthHeader(),
			'Content-Type': 'application/sparql-update',
		},
		body: scopeUpdate(update),
	})
	if (!res.ok) throw new FusekiError(`SPARQL update failed: ${await res.text()}`, res.status)
}

/**
 * Load Turtle into a named graph via the Graph Store Protocol.
 * `replace` does PUT (drop+replace the graph); otherwise POST (merge).
 */
export async function loadTurtle(
	graph: string | null,
	turtle: string,
	replace = true,
): Promise<void> {
	assertConfigured()
	// graph === null → the default graph (where read/write queries operate);
	// a named graph IRI → a separate graph (used for SHACL shapes).
	const target = graph === null ? 'default' : `graph=${encodeURIComponent(graph)}`
	const url = `${datasetEndpoint('data')}?${target}`
	const res = await fetch(url, {
		method: replace ? 'PUT' : 'POST',
		headers: { Authorization: fusekiAuthHeader(), 'Content-Type': 'text/turtle' },
		body: turtle,
	})
	if (!res.ok) throw new FusekiError(`Graph load failed: ${await res.text()}`, res.status)
}

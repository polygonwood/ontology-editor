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

/** Fuseki admin endpoint (server-level, not dataset-scoped). */
function adminUrl(path: string): string {
	return `${getConfig().url.replace(/\/$/, '')}/$/${path}`
}

/** True if the configured dataset already exists on the server. */
export async function datasetExists(): Promise<boolean> {
	assertConfigured()
	const res = await fetch(adminUrl('datasets'), { headers: { Authorization: fusekiAuthHeader() } })
	if (!res.ok) throw new FusekiError(`Listing datasets failed: ${await res.text()}`, res.status)
	const body = (await res.json()) as { datasets?: { 'ds.name'?: string }[] }
	const ds = getConfig().dataset
	const names = (body.datasets ?? []).map((d) => d['ds.name'])
	return names.includes(`/${ds}`) || names.includes(ds)
}

/** All dataset names on the server (leading slash stripped), sorted. For the Settings picker. */
export async function listDatasetNames(): Promise<string[]> {
	assertConfigured()
	const res = await fetch(adminUrl('datasets'), { headers: { Authorization: fusekiAuthHeader() } })
	if (!res.ok) throw new FusekiError(`Listing datasets failed: ${await res.text()}`, res.status)
	const body = (await res.json()) as { datasets?: { 'ds.name'?: string }[] }
	return (body.datasets ?? [])
		.map((d) => (d['ds.name'] ?? '').replace(/^\//, ''))
		.filter(Boolean)
		.sort((a, b) => a.localeCompare(b))
}

/** Create the configured dataset as TDB2 (requires admin privileges on the server). */
export async function createDataset(): Promise<void> {
	assertConfigured()
	const res = await fetch(adminUrl('datasets'), {
		method: 'POST',
		headers: {
			Authorization: fusekiAuthHeader(),
			'Content-Type': 'application/x-www-form-urlencoded',
		},
		body: new URLSearchParams({ dbName: getConfig().dataset, dbType: 'tdb2' }),
	})
	if (!res.ok) throw new FusekiError(`Creating dataset failed: ${await res.text()}`, res.status)
}

/** Create the configured dataset if it doesn't exist yet. Returns whether it was created. */
export async function ensureDataset(): Promise<boolean> {
	if (await datasetExists()) return false
	await createDataset()
	return true
}

/**
 * Run a SELECT/ASK query, returning SPARQL JSON results.
 * `scoped` (default true) restricts reads to the configured named graph; pass `false` to query the
 * whole dataset (e.g. to enumerate all named graphs for the picker).
 */
export async function sparqlSelect(
	query: string,
	{ scoped = true }: { scoped?: boolean } = {},
): Promise<SparqlSelectResult> {
	assertConfigured()
	const res = await fetch(`${datasetEndpoint('sparql')}${scoped ? readGraphParam() : ''}`, {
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

/**
 * Fetch the ontology data graph serialized as Turtle (Graph Store Protocol GET).
 * Uses the configured named graph if set, otherwise the default graph (where the ontology lives).
 * Shapes graphs are not included.
 */
export async function fetchGraphTurtle(): Promise<string> {
	assertConfigured()
	const graph = getConfig().graph
	const target = graph ? `graph=${encodeURIComponent(graph)}` : 'default'
	const res = await fetch(`${datasetEndpoint('data')}?${target}`, {
		headers: { Authorization: fusekiAuthHeader(), Accept: 'text/turtle' },
	})
	if (!res.ok) throw new FusekiError(`Export failed: ${await res.text()}`, res.status)
	return await res.text()
}

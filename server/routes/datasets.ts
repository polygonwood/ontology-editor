import { Hono } from 'hono'
import type { DatasetStats } from '../../src/types/ontology'
import { getConfig } from '../lib/config'
import { FusekiError, sparqlSelect } from '../lib/fuseki'

export const datasetRoutes = new Hono()

datasetRoutes.get('/', async (c) => {
	try {
		// Unscoped: report the whole dataset (all named graphs), regardless of the active graph.
		const unscoped = { scoped: false }
		const total = await sparqlSelect(
			'SELECT (COUNT(*) AS ?c) WHERE { { ?s ?p ?o } UNION { GRAPH ?g { ?s ?p ?o } } }',
			unscoped,
		)
		const perGraph = await sparqlSelect(
			'SELECT ?g (COUNT(*) AS ?c) WHERE { GRAPH ?g { ?s ?p ?o } } GROUP BY ?g ORDER BY DESC(?c)',
			unscoped,
		)
		const defaultCount = await sparqlSelect('SELECT (COUNT(*) AS ?c) WHERE { ?s ?p ?o }', unscoped)
		const graphs = perGraph.results.bindings.map((b) => ({
			graph: b.g?.value ?? '(default)',
			triples: Number(b.c?.value ?? 0),
		}))
		const defaultTriples = Number(defaultCount.results.bindings[0]?.c?.value ?? 0)
		if (defaultTriples > 0) graphs.unshift({ graph: 'default (data)', triples: defaultTriples })
		const stats: DatasetStats = {
			dataset: getConfig().dataset,
			triples: Number(total.results.bindings[0]?.c?.value ?? 0),
			graphs,
		}
		return c.json(stats)
	} catch (err) {
		const status = err instanceof FusekiError ? err.status : 500
		return c.json({ error: err instanceof Error ? err.message : 'Stats failed' }, status as never)
	}
})

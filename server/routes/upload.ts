import { Hono } from 'hono'
import { Parser } from 'n3'
import { getConfig } from '../lib/config'
import { FusekiError, loadTurtle } from '../lib/fuseki'

export const uploadRoutes = new Hono()

const GRAPH_PREFIX = 'urn:ontology-web:graph:'

/** Slugify a filename/name into a stable graph segment. */
function graphName(name: string): string {
	const slug = name
		.replace(/\.(ttl|turtle|n3|nt|rdf|owl)$/i, '')
		.replace(/[^a-zA-Z0-9_-]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.toLowerCase()
	return `${GRAPH_PREFIX}${slug || 'upload'}`
}

interface ParseResult {
	triples: number
	prefixes: Record<string, string>
}

/**
 * Parse Turtle, collecting triple count + prefixes. Rejects on malformed input.
 * N3's callback form parses asynchronously, so this returns a Promise — the prefix
 * callback (3rd arg) fires per `@prefix`, the main callback's final call (quad === null) ends it.
 */
function parseTurtle(turtle: string): Promise<ParseResult> {
	return new Promise((resolve, reject) => {
		const parser = new Parser()
		let triples = 0
		const prefixes: Record<string, string> = {}
		parser.parse(
			turtle,
			(err, quad) => {
				if (err) reject(err)
				else if (quad) triples++
				else resolve({ triples, prefixes })
			},
			(prefix, iri) => {
				prefixes[prefix] = typeof iri === 'string' ? iri : (iri?.value ?? String(iri))
			},
		)
	})
}

uploadRoutes.post('/', async (c) => {
	const {
		name,
		turtle,
		replace = true,
		isShapes = false,
	} = await c.req.json<{ name: string; turtle: string; replace?: boolean; isShapes?: boolean }>()
	if (!turtle || !name) return c.json({ error: 'Missing name or turtle' }, 400)

	let parsed: ParseResult
	try {
		parsed = await parseTurtle(turtle)
	} catch (err) {
		return c.json({ error: `Invalid Turtle: ${err instanceof Error ? err.message : err}` }, 400)
	}

	// Data loads into the configured ontology graph (default graph unless a named graph is set in
	// Settings) and merges with prior uploads. Shapes load into a dedicated named graph so the SHACL
	// validator can find them and they never pollute the data queried by views/editor (§4, §7).
	const graph = isShapes ? `${graphName(name)}-shapes` : getConfig().graph || null
	try {
		await loadTurtle(graph, turtle, isShapes ? replace : false)
	} catch (err) {
		const status = err instanceof FusekiError ? err.status : 500
		return c.json({ error: err instanceof Error ? err.message : 'Load failed' }, status as never)
	}

	return c.json({
		ok: true,
		graph: graph ?? 'default',
		triples: parsed.triples,
		prefixes: parsed.prefixes,
		isShapes,
	})
})

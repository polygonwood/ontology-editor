import { Hono } from 'hono'
import { FusekiError, sparqlConstruct } from '../lib/fuseki'
import { validateShacl } from '../lib/shacl'

export const validateRoutes = new Hono()

/** Turtle of every shapes graph (named graphs whose IRI ends in "-shapes"). */
const SHAPES_CONSTRUCT = `CONSTRUCT { ?s ?p ?o }
WHERE { GRAPH ?g { ?s ?p ?o } FILTER(STRENDS(STR(?g), "-shapes")) }`

/** Concise description of one focus node (its outgoing triples + types of its objects). */
function focusConstruct(focusNode: string): string {
	const e = `<${focusNode.replace(/[<>"]/g, '')}>`
	return `CONSTRUCT { ${e} ?p ?o . ?o a ?ot }
WHERE { ${e} ?p ?o . OPTIONAL { ?o a ?ot } }`
}

validateRoutes.post('/', async (c) => {
	const { focusNode } = await c.req
		.json<{ focusNode?: string }>()
		.catch(() => ({ focusNode: undefined }))
	try {
		const shapesTurtle = await sparqlConstruct(SHAPES_CONSTRUCT)
		if (!shapesTurtle.trim()) return c.json({ results: [], hasShapes: false })
		const dataConstruct = focusNode
			? focusConstruct(focusNode)
			: 'CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o } LIMIT 20000'
		const dataTurtle = await sparqlConstruct(dataConstruct)
		let results = await validateShacl(shapesTurtle, dataTurtle)
		if (focusNode) results = results.filter((r) => r.focusNode === focusNode)
		return c.json({ results, hasShapes: true })
	} catch (err) {
		const status = err instanceof FusekiError ? err.status : 500
		return c.json(
			{ error: err instanceof Error ? err.message : 'Validation failed' },
			status as never,
		)
	}
})

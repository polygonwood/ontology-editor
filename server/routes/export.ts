import { Hono } from 'hono'
import { getConfig } from '../lib/config'
import { FusekiError, fetchGraphTurtle } from '../lib/fuseki'

export const exportRoutes = new Hono()

/** Download the current ontology data graph as a Turtle file. */
exportRoutes.get('/', async (c) => {
	try {
		const turtle = await fetchGraphTurtle()
		c.header('Content-Type', 'text/turtle; charset=utf-8')
		c.header('Content-Disposition', `attachment; filename="${getConfig().dataset}.ttl"`)
		return c.body(turtle)
	} catch (err) {
		const status = err instanceof FusekiError ? err.status : 500
		return c.json({ error: err instanceof Error ? err.message : 'Export failed' }, status as never)
	}
})

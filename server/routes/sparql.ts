import { Hono } from 'hono'
import { FusekiError, sparqlConstruct, sparqlSelect, sparqlUpdate } from '../lib/fuseki'
import { guardUpdate } from '../lib/sparql'

export const sparqlRoutes = new Hono()

function handleError(err: unknown): { status: number; body: { error: string } } {
	if (err instanceof FusekiError) return { status: err.status, body: { error: err.message } }
	return { status: 500, body: { error: err instanceof Error ? err.message : 'Unknown error' } }
}

sparqlRoutes.post('/select', async (c) => {
	const { query, scoped = true } = await c.req.json<{ query: string; scoped?: boolean }>()
	if (!query) return c.json({ error: 'Missing query' }, 400)
	try {
		// `scoped: false` queries the whole dataset (all graphs) — used for cross-graph label lookups.
		return c.json(await sparqlSelect(query, { scoped }))
	} catch (err) {
		const { status, body } = handleError(err)
		return c.json(body, status as never)
	}
})

sparqlRoutes.post('/construct', async (c) => {
	const { query } = await c.req.json<{ query: string }>()
	if (!query) return c.json({ error: 'Missing query' }, 400)
	try {
		const ntriples = await sparqlConstruct(query)
		return c.json({ ntriples })
	} catch (err) {
		const { status, body } = handleError(err)
		return c.json(body, status as never)
	}
})

sparqlRoutes.post('/update', async (c) => {
	const { update } = await c.req.json<{ update: string }>()
	if (!update) return c.json({ error: 'Missing update' }, 400)
	const guard = guardUpdate(update)
	if (!guard.ok) return c.json({ error: guard.reason }, 422)
	try {
		await sparqlUpdate(update)
		return c.json({ ok: true })
	} catch (err) {
		const { status, body } = handleError(err)
		return c.json(body, status as never)
	}
})

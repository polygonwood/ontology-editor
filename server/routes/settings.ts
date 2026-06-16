import { Hono } from 'hono'
import { type FusekiConfig, getConfig, getDefaults, resetConfig, setConfig } from '../lib/config'
import { sparqlSelect } from '../lib/fuseki'

export const settingsRoutes = new Hono()

/** Public view of the config — never expose the password, only whether one is set. */
function sanitize(c: FusekiConfig) {
	return {
		url: c.url,
		dataset: c.dataset,
		user: c.user,
		graph: c.graph,
		hasPassword: Boolean(c.password),
	}
}

/** Quick reachability probe against the current connection. */
async function probe(): Promise<{ ok: boolean; triples?: number; error?: string }> {
	try {
		const r = await sparqlSelect('SELECT (COUNT(*) AS ?c) WHERE { ?s ?p ?o }')
		return { ok: true, triples: Number(r.results.bindings[0]?.c?.value ?? 0) }
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : 'unreachable' }
	}
}

settingsRoutes.get('/', async (c) => {
	return c.json({
		config: sanitize(getConfig()),
		defaults: sanitize(getDefaults()),
		status: await probe(),
	})
})

settingsRoutes.put('/', async (c) => {
	const body = await c.req.json<Partial<FusekiConfig> & { reset?: boolean }>()
	if (body.reset) {
		resetConfig()
		return c.json({ config: sanitize(getConfig()), status: await probe() })
	}
	const patch: Partial<FusekiConfig> = {}
	if (typeof body.url === 'string') patch.url = body.url.trim()
	if (typeof body.dataset === 'string') patch.dataset = body.dataset.trim()
	if (typeof body.user === 'string') patch.user = body.user.trim()
	if (typeof body.graph === 'string') patch.graph = body.graph.trim()
	// Only change the password when a non-empty value is sent (blank = keep current).
	if (typeof body.password === 'string' && body.password.length > 0) patch.password = body.password
	setConfig(patch)
	return c.json({ config: sanitize(getConfig()), status: await probe() })
})

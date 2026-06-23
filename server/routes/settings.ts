import { Hono } from 'hono'
import { type FusekiConfig, getConfig, getDefaults, resetConfig, setConfig } from '../lib/config'
import { ensureDataset, listDatasetNames, sparqlSelect } from '../lib/fuseki'

export const settingsRoutes = new Hono()

interface ProbeStatus {
	ok: boolean
	triples?: number
	error?: string
	created?: boolean
}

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

/** Probe reachability against the current connection (read-only, no side effects). */
async function probe(created = false): Promise<ProbeStatus> {
	try {
		const r = await sparqlSelect('SELECT (COUNT(*) AS ?c) WHERE { ?s ?p ?o }')
		return { ok: true, triples: Number(r.results.bindings[0]?.c?.value ?? 0), created }
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : 'unreachable', created }
	}
}

/** Create the dataset if missing (explicit save only), then probe. */
async function ensureAndProbe(): Promise<ProbeStatus> {
	let created = false
	try {
		created = await ensureDataset()
	} catch {
		// Couldn't create (e.g. credentials lack admin rights) — the probe reports the real error.
	}
	return probe(created)
}

settingsRoutes.get('/', async (c) => {
	return c.json({
		config: sanitize(getConfig()),
		defaults: sanitize(getDefaults()),
		status: await probe(),
	})
})

/** Existing dataset names on the server, for the Settings picker. Empty (not an error) if unreachable. */
settingsRoutes.get('/datasets', async (c) => {
	try {
		return c.json({ datasets: await listDatasetNames() })
	} catch {
		return c.json({ datasets: [] })
	}
})

settingsRoutes.put('/', async (c) => {
	const body = await c.req.json<Partial<FusekiConfig> & { reset?: boolean }>()
	if (body.reset) {
		resetConfig()
		return c.json({ config: sanitize(getConfig()), status: await ensureAndProbe() })
	}
	const patch: Partial<FusekiConfig> = {}
	if (typeof body.url === 'string') patch.url = body.url.trim()
	if (typeof body.dataset === 'string') patch.dataset = body.dataset.trim()
	if (typeof body.user === 'string') patch.user = body.user.trim()
	if (typeof body.graph === 'string') patch.graph = body.graph.trim()
	// Only change the password when a non-empty value is sent (blank = keep current).
	if (typeof body.password === 'string' && body.password.length > 0) patch.password = body.password
	setConfig(patch)
	return c.json({ config: sanitize(getConfig()), status: await ensureAndProbe() })
})

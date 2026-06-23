import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { getConfig } from './lib/config'
import { env } from './lib/env'
import { chatRoutes } from './routes/chat'
import { datasetRoutes } from './routes/datasets'
import { exportRoutes } from './routes/export'
import { profileRoutes } from './routes/profile'
import { settingsRoutes } from './routes/settings'
import { sparqlRoutes } from './routes/sparql'
import { uploadRoutes } from './routes/upload'
import { validateRoutes } from './routes/validate'

const app = new Hono()
app.use('*', logger())

const api = new Hono()

api.get('/health', (c) => {
	const cfg = getConfig()
	return c.json({
		ok: true,
		fuseki: {
			url: cfg.url,
			dataset: cfg.dataset,
			graph: cfg.graph,
			configured: Boolean(cfg.password),
		},
		chat: { configured: Boolean(env.anthropicApiKey), model: env.anthropicModel },
	})
})

api.route('/sparql', sparqlRoutes)
api.route('/upload', uploadRoutes)
api.route('/datasets', datasetRoutes)
api.route('/export', exportRoutes)
api.route('/profile', profileRoutes)
api.route('/validate', validateRoutes)
api.route('/chat', chatRoutes)
api.route('/settings', settingsRoutes)

app.route('/api', api)

serve({ fetch: app.fetch, port: env.bffPort }, (info) => {
	const cfg = getConfig()
	console.log(`BFF listening on http://localhost:${info.port} (Fuseki: ${cfg.url}/${cfg.dataset})`)
	if (!cfg.password) {
		console.warn('⚠ No Fuseki password — SPARQL routes return 503 until set via Settings or .env.')
	}
})

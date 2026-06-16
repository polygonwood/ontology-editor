import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')

/** Minimal .env loader so the BFF has no dotenv dependency. */
function loadDotEnv() {
	try {
		const text = readFileSync(join(root, '.env'), 'utf8')
		for (const line of text.split('\n')) {
			const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
			if (m && process.env[m[1]] === undefined) {
				process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
			}
		}
	} catch {
		// no .env file — rely on the process environment
	}
}

loadDotEnv()

/** Defaults seeded from .env / process env (the "what we have now" baseline). */
export const env = {
	fusekiUrl: (process.env.FUSEKI_URL ?? 'http://localhost:3030').replace(/\/$/, ''),
	fusekiDataset: process.env.FUSEKI_DATASET ?? 'ontology_web',
	fusekiUser: process.env.FUSEKI_USER ?? 'admin',
	fusekiPassword: process.env.FUSEKI_PASSWORD ?? '',
	fusekiGraph: process.env.FUSEKI_GRAPH ?? '',
	bffPort: Number(process.env.BFF_PORT ?? 8787),
	anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
	anthropicModel: process.env.ANTHROPIC_MODEL ?? 'claude-opus-4-8',
}

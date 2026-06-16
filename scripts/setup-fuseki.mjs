#!/usr/bin/env node
/**
 * Idempotently provision the dedicated `ontology_web` dataset on the reused Fuseki server.
 * Credentials come from this app's own .env (never from sibling projects).
 *
 * Usage: node scripts/setup-fuseki.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Minimal .env loader (no dependency).
function loadEnv() {
	try {
		const text = readFileSync(join(__dirname, '..', '.env'), 'utf8')
		for (const line of text.split('\n')) {
			const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
			if (m && process.env[m[1]] === undefined) {
				process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
			}
		}
	} catch {
		// no .env — rely on process env
	}
}

loadEnv()

const FUSEKI_URL = (process.env.FUSEKI_URL ?? 'http://localhost:3030').replace(/\/$/, '')
const DATASET = process.env.FUSEKI_DATASET ?? 'ontology_web'
const USER = process.env.FUSEKI_USER ?? 'admin'
const PASSWORD = process.env.FUSEKI_PASSWORD ?? ''

if (!PASSWORD) {
	console.error(
		'\n✗ FUSEKI_PASSWORD is not set. Copy .env.example to .env and fill in the Fuseki admin\n' +
			'  credentials, then re-run: npm run setup:fuseki\n',
	)
	process.exit(1)
}

const auth = `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}`

async function listDatasets() {
	const res = await fetch(`${FUSEKI_URL}/$/datasets`, { headers: { Authorization: auth } })
	if (res.status === 401) throw new Error('401 Unauthorized — check FUSEKI_USER/FUSEKI_PASSWORD')
	if (!res.ok) throw new Error(`GET /$/datasets failed: ${res.status}`)
	const body = await res.json()
	return (body.datasets ?? []).map((d) => d['ds.name'])
}

async function createDataset() {
	const res = await fetch(`${FUSEKI_URL}/$/datasets`, {
		method: 'POST',
		headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ dbName: DATASET, dbType: 'tdb2' }),
	})
	if (!res.ok) throw new Error(`Create dataset failed: ${res.status} ${await res.text()}`)
}

try {
	const names = await listDatasets()
	const target = `/${DATASET}`
	if (names.includes(target) || names.includes(DATASET)) {
		console.log(`✓ Dataset "${DATASET}" already exists at ${FUSEKI_URL}. Nothing to do.`)
	} else {
		await createDataset()
		console.log(`✓ Created TDB2 dataset "${DATASET}" at ${FUSEKI_URL}.`)
	}
	const others = names.filter((n) => n !== target && n !== `/${DATASET}`)
	if (others.length) console.log(`  (left existing datasets untouched: ${others.join(', ')})`)
} catch (err) {
	console.error(`✗ ${err.message}`)
	process.exit(1)
}

import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { env } from './env'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SETTINGS_FILE = join(root, '.fuseki-settings.local.json')

/** The live Fuseki connection settings. `graph` empty = use the default graph. */
export interface FusekiConfig {
	url: string
	dataset: string
	user: string
	password: string
	graph: string
}

function defaults(): FusekiConfig {
	return {
		url: env.fusekiUrl,
		dataset: env.fusekiDataset,
		user: env.fusekiUser,
		password: env.fusekiPassword,
		graph: env.fusekiGraph,
	}
}

let config: FusekiConfig = defaults()

// Apply any persisted overrides on startup (so a saved setting survives restarts).
try {
	if (existsSync(SETTINGS_FILE)) {
		config = { ...config, ...JSON.parse(readFileSync(SETTINGS_FILE, 'utf8')) }
	}
} catch {
	// ignore a corrupt settings file — fall back to defaults
}

export function getConfig(): FusekiConfig {
	return config
}

/** Merge a partial update, persist it, and return the new config. */
export function setConfig(patch: Partial<FusekiConfig>): FusekiConfig {
	config = { ...config, ...patch }
	try {
		writeFileSync(SETTINGS_FILE, JSON.stringify(config, null, 2))
	} catch {
		// non-fatal: settings just won't persist across restarts
	}
	return config
}

/** Reset to the .env defaults and drop the persisted override file. */
export function resetConfig(): FusekiConfig {
	config = defaults()
	try {
		if (existsSync(SETTINGS_FILE)) unlinkSync(SETTINGS_FILE)
	} catch {
		// ignore
	}
	return config
}

export function getDefaults(): FusekiConfig {
	return defaults()
}

export function fusekiAuthHeader(): string {
	return `Basic ${Buffer.from(`${config.user}:${config.password}`).toString('base64')}`
}

export function datasetEndpoint(suffix: 'sparql' | 'update' | 'data' | ''): string {
	const base = `${config.url.replace(/\/$/, '')}/${config.dataset}`
	return suffix ? `${base}/${suffix}` : base
}

/** `?default-graph-uri=…` for reads, so default-graph queries read from the configured graph. */
export function readGraphParam(): string {
	return config.graph ? `?default-graph-uri=${encodeURIComponent(config.graph)}` : ''
}

/**
 * Scope an UPDATE to the configured named graph. INSERT/DELETE DATA get a GRAPH block;
 * modify forms (DELETE/INSERT/WHERE) get a WITH prefix. No-op when no graph is configured.
 */
export function scopeUpdate(update: string): string {
	const g = config.graph
	if (!g) return update
	const gref = `<${g}>`
	const data = update.match(/^\s*(INSERT|DELETE)\s+DATA\s*\{([\s\S]*)\}\s*$/i)
	if (data) return `${data[1]} DATA { GRAPH ${gref} {${data[2]}} }`
	return `WITH ${gref}\n${update}`
}

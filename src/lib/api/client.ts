import type { DatasetProfile } from '@/lib/rdf/profile'
import type { ShaclResult, SparqlSelectResult } from '@/types/ontology'

async function post<T>(path: string, body: unknown): Promise<T> {
	const res = await fetch(`/api${path}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	})
	const data = await res.json().catch(() => ({}))
	if (!res.ok)
		throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
	return data as T
}

async function get<T>(path: string): Promise<T> {
	const res = await fetch(`/api${path}`)
	const data = await res.json().catch(() => ({}))
	if (!res.ok)
		throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
	return data as T
}

async function put<T>(path: string, body: unknown): Promise<T> {
	const res = await fetch(`/api${path}`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	})
	const data = await res.json().catch(() => ({}))
	if (!res.ok)
		throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
	return data as T
}

export interface FusekiSettings {
	url: string
	dataset: string
	user: string
	graph: string
	hasPassword: boolean
}
export interface SettingsResponse {
	config: FusekiSettings
	defaults?: FusekiSettings
	status: { ok: boolean; triples?: number; error?: string; created?: boolean }
}
export interface SettingsUpdate {
	url?: string
	dataset?: string
	user?: string
	password?: string
	graph?: string
	reset?: boolean
}

export const api = {
	health: () =>
		get<{
			ok: boolean
			fuseki: { url: string; dataset: string; graph: string; configured: boolean }
			chat: { configured: boolean; model: string }
		}>('/health'),
	select: (query: string, scoped = true) =>
		post<SparqlSelectResult>('/sparql/select', { query, scoped }),
	construct: (query: string) => post<{ ntriples: string }>('/sparql/construct', { query }),
	update: (update: string) => post<{ ok: true }>('/sparql/update', { update }),
	upload: (body: { name: string; turtle: string; replace?: boolean; isShapes?: boolean }) =>
		post<{
			ok: true
			graph: string
			triples: number
			prefixes: Record<string, string>
			isShapes: boolean
		}>('/upload', body),
	datasets: () =>
		get<{ dataset: string; triples: number; graphs: { graph: string; triples: number }[] }>(
			'/datasets',
		),
	validate: (focusNode?: string) =>
		post<{ results: ShaclResult[]; hasShapes: boolean }>('/validate', { focusNode }),
	profile: () => get<DatasetProfile>('/profile'),
	getSettings: () => get<SettingsResponse>('/settings'),
	listServerDatasets: () => get<{ datasets: string[] }>('/settings/datasets'),
	saveSettings: (body: SettingsUpdate) => put<SettingsResponse>('/settings', body),
}

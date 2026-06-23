import type { PrefixMap } from '@/types/ontology'

/** Curated default prefixes (rdf-ontology rule). Extended at runtime from uploads. */
export const DEFAULT_PREFIXES: PrefixMap = {
	rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
	rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
	owl: 'http://www.w3.org/2002/07/owl#',
	xsd: 'http://www.w3.org/2001/XMLSchema#',
	sh: 'http://www.w3.org/ns/shacl#',
	skos: 'http://www.w3.org/2004/02/skos/core#',
	dcterms: 'http://purl.org/dc/terms/',
	prov: 'http://www.w3.org/ns/prov#',
	skerpa: 'https://skerpa.ai/ontology#',
	bridge: 'https://skerpa.ai/bridge#',
	ver: 'https://skerpa.ai/versioning#',
	ext: 'https://skerpa.ai/versioning-extension#',
}

/** Stable color per prefix for node coloring in the graph. */
const PALETTE = [
	'#6aa9ff',
	'#b388ff',
	'#58d68d',
	'#ffd166',
	'#ff6b6b',
	'#4dd0e1',
	'#f48fb1',
	'#a5d6a7',
	'#ffab91',
	'#9fa8da',
]

let mutablePrefixes: PrefixMap = { ...DEFAULT_PREFIXES }

export function getPrefixes(): PrefixMap {
	return mutablePrefixes
}

/** Merge newly-discovered prefixes (from an upload) into the live map. */
export function mergePrefixes(incoming: PrefixMap): void {
	mutablePrefixes = { ...mutablePrefixes, ...incoming }
}

/**
 * Drop everything learned from uploads, back to the curated defaults. Call on a connection/dataset
 * switch so a previous dataset's prefixes don't leak into labels, coloring, or the IRI picker.
 */
export function resetPrefixes(): void {
	mutablePrefixes = { ...DEFAULT_PREFIXES }
}

// Path/host tokens too generic to make a useful prefix on their own.
const GENERIC_NS_TOKENS = new Set([
	'ontology',
	'ontologies',
	'vocab',
	'vocabulary',
	'schema',
	'schemas',
	'ns',
	'core',
	'def',
	'terms',
	'resource',
	'resources',
	'rdf',
	'graph',
	'www',
])

/** Derive a short, readable prefix label from a namespace IRI (e.g. http://tamtam.to/ontology# → tamtam). */
function derivePrefix(ns: string): string {
	const body = ns.replace(/^https?:\/\//, '').replace(/[#/]+$/, '')
	const parts = body.split(/[#/]/).filter(Boolean)
	let cand = ''
	for (let i = parts.length - 1; i >= 0; i--) {
		if (!GENERIC_NS_TOKENS.has(parts[i].toLowerCase())) {
			cand = parts[i]
			break
		}
	}
	if (!cand) cand = parts[0] ?? 'ns'
	cand = cand
		.split('.')[0]
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')
	if (!cand) cand = 'ns'
	return /^[0-9]/.test(cand) ? `n${cand}` : cand
}

/**
 * Ensure every given namespace has a prefix in the live map, generating compact ones for any that
 * don't (so IRIs from a dataset without stored @prefix declarations still render as `prefix:Local`
 * and round-trip through `expand`). Idempotent.
 */
export function registerNamespacePrefixes(namespaces: string[]): void {
	const next = { ...mutablePrefixes }
	const taken = new Set(Object.keys(next))
	const known = new Set(Object.values(next))
	let changed = false
	for (const ns of namespaces) {
		if (!ns || known.has(ns)) continue
		const base = derivePrefix(ns)
		let pfx = base
		let i = 2
		while (taken.has(pfx)) pfx = `${base}${i++}`
		next[pfx] = ns
		taken.add(pfx)
		known.add(ns)
		changed = true
	}
	if (changed) mutablePrefixes = next
}

/**
 * Expand a CURIE (`prefix:local`) to a full IRI using the live prefix map.
 * Full IRIs (http/https/urn/…) and unknown prefixes are returned unchanged, so it's safe to
 * run on any user-entered predicate/IRI. Prevents `rdfs:label` being stored as a bogus `<rdfs:label>`.
 */
export function expand(value: string): string {
	const v = value.trim()
	const m = v.match(/^([A-Za-z][\w.-]*):(.*)$/)
	if (!m) return v
	const [, prefix, local] = m
	const ns = mutablePrefixes[prefix]
	return ns ? ns + local : v
}

/** Shorten an IRI to `prefix:local` when a known namespace matches. */
export function shorten(iri: string): string {
	for (const [prefix, ns] of Object.entries(mutablePrefixes)) {
		if (iri.startsWith(ns)) return `${prefix}:${iri.slice(ns.length)}`
	}
	return iri
}

/** The namespace IRI an entity belongs to, or '' if none known. */
export function namespaceOf(iri: string): string {
	const hash = iri.lastIndexOf('#')
	const slash = iri.lastIndexOf('/')
	const cut = Math.max(hash, slash)
	return cut >= 0 ? iri.slice(0, cut + 1) : ''
}

/** The prefix label for an IRI, or '' if none known. */
export function prefixOf(iri: string): string {
	for (const [prefix, ns] of Object.entries(mutablePrefixes)) {
		if (iri.startsWith(ns)) return prefix
	}
	return ''
}

/** Human label: prefer the local name after # or /, else the full IRI. */
export function localName(iri: string): string {
	const ns = namespaceOf(iri)
	return ns ? iri.slice(ns.length) : iri
}

const colorCache = new Map<string, string>()

/** Pinned colors for the common ontology meta-kinds, so they never collide via hashing. */
const FIXED_COLORS: Record<string, string> = {
	'http://www.w3.org/2002/07/owl#Class': '#6aa9ff', // blue
	'http://www.w3.org/2000/01/rdf-schema#Class': '#6aa9ff',
	'http://www.w3.org/2002/07/owl#ObjectProperty': '#b388ff', // purple
	'http://www.w3.org/2002/07/owl#DatatypeProperty': '#58d68d', // green
	'http://www.w3.org/2002/07/owl#AnnotationProperty': '#ffd166', // amber
	'http://www.w3.org/1999/02/22-rdf-syntax-ns#Property': '#b388ff',
	'http://www.w3.org/2002/07/owl#Ontology': '#8b93a7', // gray
}

/** Deterministic color for a type/namespace key — pinned for OWL kinds, hashed otherwise. */
export function colorFor(key: string): string {
	if (!key) return '#8b93a7'
	if (FIXED_COLORS[key]) return FIXED_COLORS[key]
	const cached = colorCache.get(key)
	if (cached) return cached
	let hash = 0
	for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0
	const color = PALETTE[hash % PALETTE.length]
	colorCache.set(key, color)
	return color
}

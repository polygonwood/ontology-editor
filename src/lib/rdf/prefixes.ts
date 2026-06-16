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

/** Deterministic color for a namespace/prefix key. */
export function colorFor(key: string): string {
	if (!key) return '#8b93a7'
	const cached = colorCache.get(key)
	if (cached) return cached
	let hash = 0
	for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0
	const color = PALETTE[hash % PALETTE.length]
	colorCache.set(key, color)
	return color
}

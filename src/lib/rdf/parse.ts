import { Parser, type Quad } from 'n3'
import type { GraphTriple, PrefixMap } from '@/types/ontology'

/** Parse N-Triples (the BFF's CONSTRUCT output) into GraphTriple[]. */
export function parseNTriples(ntriples: string): GraphTriple[] {
	if (!ntriples.trim()) return []
	const quads = new Parser({ format: 'N-Triples' }).parse(ntriples)
	return quads.map(quadToTriple)
}

function quadToTriple(q: Quad): GraphTriple {
	const o = q.object
	const isLiteral = o.termType === 'Literal'
	return {
		subject: q.subject.value,
		predicate: q.predicate.value,
		object: o.value,
		objectIsLiteral: isLiteral,
		subjectBlank: q.subject.termType === 'BlankNode',
		objectBlank: o.termType === 'BlankNode',
		datatype: isLiteral && 'datatype' in o ? o.datatype?.value : undefined,
		lang: isLiteral && 'language' in o && o.language ? o.language : undefined,
	}
}

export interface TurtlePreview {
	triples: number
	prefixes: PrefixMap
	error?: string
}

/**
 * Client-side validation/preview of a Turtle file before upload.
 * Synchronous `parse(str)` returns all quads at once and throws on malformed input — the server
 * extracts prefixes authoritatively, so the preview only needs a count and an error check.
 */
export function previewTurtle(turtle: string): TurtlePreview {
	const prefixes: PrefixMap = {}
	try {
		const quads = new Parser().parse(turtle)
		return { triples: quads.length, prefixes }
	} catch (err) {
		return { triples: 0, prefixes, error: err instanceof Error ? err.message : String(err) }
	}
}

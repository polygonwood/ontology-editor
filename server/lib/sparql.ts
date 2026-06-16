/**
 * Server-side SPARQL safety guards (.claude/rules/sparql-safety.md, CONSTITUTION §Safety).
 * These are a backstop — the frontend builders already scope updates, but the BFF must not
 * trust the client.
 */

const FORBIDDEN_UPDATE = [
	/\bCLEAR\s+(ALL|DEFAULT|NAMED)\b/i,
	/\bDROP\s+(ALL|DEFAULT)\b/i,
	// DELETE WHERE with a fully-variable triple pattern (unbounded wipe).
	/\bDELETE\s+WHERE\s*\{\s*\?\w+\s+\?\w+\s+\?\w+\s*\.?\s*\}/i,
]

export interface GuardResult {
	ok: boolean
	reason?: string
}

export function guardUpdate(update: string): GuardResult {
	for (const re of FORBIDDEN_UPDATE) {
		if (re.test(update)) {
			return { ok: false, reason: `Refused unsafe update matching ${re}` }
		}
	}
	// A DELETE with a fully-unbound WHERE and no constants is rejected as unscoped.
	if (
		/\bDELETE\b/i.test(update) &&
		!/<[^>]+>/.test(update) &&
		!/\b(GRAPH|urn:|https?:)/i.test(update)
	) {
		return { ok: false, reason: 'Refused unscoped DELETE (no bound subject IRI).' }
	}
	return { ok: true }
}

/** Distinguish query vs update operations from a raw SPARQL string. */
export function isUpdate(sparql: string): boolean {
	return /\b(INSERT|DELETE|LOAD|CLEAR|CREATE|DROP|COPY|MOVE|ADD)\b/i.test(sparql)
}

import { Hono } from 'hono'
import {
	ABOX_CLASSES_QUERY,
	assembleProfile,
	type ClassCount,
	INSTANCE_COUNT_QUERY,
	SCHEMA_COUNT_QUERY,
} from '../../src/lib/rdf/profile'
import { FusekiError, sparqlSelect } from '../lib/fuseki'

export const profileRoutes = new Hono()

/** Profile the connected dataset/graph: detect T-Box/A-Box and list classes with instance counts. */
profileRoutes.get('/', async (c) => {
	try {
		const [schema, inst, classes] = await Promise.all([
			sparqlSelect(SCHEMA_COUNT_QUERY),
			sparqlSelect(INSTANCE_COUNT_QUERY),
			sparqlSelect(ABOX_CLASSES_QUERY),
		])
		const schemaCount = Number(schema.results.bindings[0]?.c?.value ?? 0)
		const instanceCount = Number(inst.results.bindings[0]?.c?.value ?? 0)
		const classRows: ClassCount[] = classes.results.bindings.map((b) => ({
			iri: b.cls?.value ?? '',
			label: b.label?.value,
			instances: Number(b.count?.value ?? 0),
		}))
		return c.json(assembleProfile(schemaCount, instanceCount, classRows))
	} catch (err) {
		const status = err instanceof FusekiError ? err.status : 500
		return c.json({ error: err instanceof Error ? err.message : 'Profile failed' }, status as never)
	}
})

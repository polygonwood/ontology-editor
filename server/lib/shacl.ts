import { Parser } from 'n3'
import SHACLValidator from 'rdf-validate-shacl'
// The validator's own RDF environment (DataFactory + Dataset + clownface + namespace).
import env from 'rdf-validate-shacl/src/defaultEnv.js'
import type { ShaclResult } from '../../src/types/ontology'

function turtleToDataset(turtle: string) {
	const quads = new Parser().parse(turtle)
	return env.dataset(quads)
}

const SEVERITY: Record<string, ShaclResult['severity']> = {
	'http://www.w3.org/ns/shacl#Violation': 'Violation',
	'http://www.w3.org/ns/shacl#Warning': 'Warning',
	'http://www.w3.org/ns/shacl#Info': 'Info',
}

/**
 * Validate `dataTurtle` against `shapesTurtle` and map the report to ShaclResult[].
 * Both inputs are Turtle/N-Triples strings fetched from Fuseki.
 */
export async function validateShacl(
	shapesTurtle: string,
	dataTurtle: string,
): Promise<ShaclResult[]> {
	if (!shapesTurtle.trim()) return []
	const shapes = turtleToDataset(shapesTurtle)
	const data = turtleToDataset(dataTurtle)
	const validator = new SHACLValidator(shapes)
	const report = await validator.validate(data)
	return report.results.map((r) => ({
		focusNode: r.focusNode?.value ?? '',
		path: typeof r.path?.value === 'string' ? r.path.value : undefined,
		message: r.message.map((m) => m.value).join(' ') || 'SHACL constraint violated',
		severity: SEVERITY[r.severity?.value ?? ''] ?? 'Violation',
	}))
}

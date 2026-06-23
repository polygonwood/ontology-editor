import { describe, expect, it } from 'vitest'
import { buildCreateEntity, buildDeleteEntity } from './builders'

describe('buildDeleteEntity', () => {
	const q = buildDeleteEntity('https://schema.org/Person')

	it('uses the DELETE…WHERE Modify form (valid under a WITH <graph> scope), not DELETE WHERE', () => {
		// `WITH <g> DELETE WHERE { }` is invalid SPARQL — the Modify form must be used instead.
		expect(q).not.toMatch(/DELETE\s+WHERE/i)
		expect(q).toMatch(/DELETE\s*\{[\s\S]*\}\s*WHERE\s*\{/i)
	})

	it('targets both the entity and references to it, in a single operation', () => {
		expect(q).toContain('<https://schema.org/Person>')
		expect(q).not.toContain(';') // single operation, so a WITH prefix applies to all of it
		expect(q).toContain('UNION')
	})

	it('stays valid when prefixed with WITH <graph> (server graph scoping)', () => {
		// the shape the BFF produces for a named-graph connection
		const scoped = `WITH <urn:g>\n${q}`
		expect(scoped).toMatch(/^WITH <urn:g>\s+DELETE\s*\{/i)
	})
})

describe('buildCreateEntity', () => {
	const TYPE = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>'
	const CLASS = 'http://www.w3.org/2002/07/owl#Class'
	const OBJ_PROP = 'http://www.w3.org/2002/07/owl#ObjectProperty'

	it('emits a single INSERT DATA with rdf:type + rdfs:label (server-scopeable)', () => {
		const q = buildCreateEntity('https://skerpa.ai/ontology#Widget', CLASS, 'Widget')
		expect(q).toMatch(/^INSERT DATA \{[\s\S]*\}$/)
		expect(q).toContain('<https://skerpa.ai/ontology#Widget>')
		expect(q).toContain(`${TYPE} <${CLASS}>`)
		expect(q).toContain('rdf-schema#label> "Widget"')
		// INSERT DATA is the form the server's scopeUpdate wraps in a GRAPH block.
		expect(q).toMatch(/^\s*INSERT\s+DATA\s*\{[\s\S]*\}\s*$/i)
	})

	it('uses rdfs:subClassOf for a class parent and includes a comment', () => {
		const q = buildCreateEntity('https://skerpa.ai/ontology#Widget', CLASS, 'Widget', {
			comment: 'a thing',
			parent: 'https://skerpa.ai/ontology#Thing',
		})
		expect(q).toContain('rdf-schema#subClassOf> <https://skerpa.ai/ontology#Thing>')
		expect(q).toContain('rdf-schema#comment> "a thing"')
	})

	it('uses rdfs:subPropertyOf for a property parent', () => {
		const q = buildCreateEntity('https://skerpa.ai/ontology#owns', OBJ_PROP, 'owns', {
			parent: 'https://skerpa.ai/ontology#relatesTo',
		})
		expect(q).toContain('subPropertyOf> <https://skerpa.ai/ontology#relatesTo>')
		expect(q).not.toContain('subClassOf')
	})

	it('rejects an IRI with unsafe characters', () => {
		expect(() => buildCreateEntity('https://x.io/a b', CLASS, 'X')).toThrow(/Unsafe IRI/)
	})
})

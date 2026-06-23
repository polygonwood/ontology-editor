import type { ElementDefinition } from 'cytoscape'
import { describe, expect, it } from 'vitest'
import { type AggEdge, buildAggregateElements } from './elements'

const byId = (els: ElementDefinition[]) => new Map(els.map((e) => [e.data.id as string, e]))

describe('buildAggregateElements', () => {
	const edges: AggEdge[] = [
		{
			sourceClass: 'http://ex/Member',
			predicate: 'http://ex/attends',
			targetClass: 'http://ex/Event',
			count: 1200,
		},
	]
	const classes = [
		{ iri: 'http://ex/Member', label: 'Member', instances: 123 },
		{ iri: 'http://ex/Event', label: 'Event', instances: 40 },
	]

	it('makes one node per class (sized by instance count) and one weighted edge', () => {
		const els = buildAggregateElements(edges, classes)
		const nodes = els.filter((e) => !e.data.source)
		const edgeEls = els.filter((e) => e.data.source)
		expect(nodes).toHaveLength(2)
		expect(edgeEls).toHaveLength(1)
		const m = byId(els)
		expect(m.get('http://ex/Member')?.data.instances).toBe(123)
		expect(m.get('http://ex/Member')?.data.agg).toBe(true)
		// bigger class → bigger node
		expect(
			(m.get('http://ex/Member')?.data.size as number) >
				(m.get('http://ex/Event')?.data.size as number),
		).toBe(true)
		expect(edgeEls[0].data.weight).toBe(1200)
		expect(edgeEls[0].data.source).toBe('http://ex/Member')
		expect(edgeEls[0].data.target).toBe('http://ex/Event')
	})

	it('creates nodes for classes that appear only on an edge endpoint', () => {
		const els = buildAggregateElements(
			[
				{
					sourceClass: 'http://ex/A',
					predicate: 'http://ex/p',
					targetClass: 'http://ex/B',
					count: 5,
				},
			],
			[],
		)
		const ids = new Set(els.filter((e) => !e.data.source).map((e) => e.data.id))
		expect(ids.has('http://ex/A')).toBe(true)
		expect(ids.has('http://ex/B')).toBe(true)
	})
})

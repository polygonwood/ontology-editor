import { describe, expect, it } from 'vitest'
import {
	ABOX_CLASSES_QUERY,
	assembleProfile,
	detectMode,
	INSTANCE_COUNT_QUERY,
	SCHEMA_COUNT_QUERY,
} from './profile'

describe('detectMode', () => {
	it('reports empty when there is nothing', () => {
		expect(detectMode(0, 0)).toBe('empty')
	})

	it('reports tbox when there are schema entities but no instances', () => {
		expect(detectMode(73, 0)).toBe('tbox')
	})

	it('reports abox when there are instances but no schema', () => {
		expect(detectMode(0, 5000)).toBe('abox')
	})

	it('reports mixed when both schema and instances are present', () => {
		expect(detectMode(73, 13)).toBe('mixed')
	})
})

describe('profiling queries', () => {
	it('count schema only by definition types, instances by non-meta types', () => {
		expect(SCHEMA_COUNT_QUERY).toContain('#ObjectProperty')
		expect(SCHEMA_COUNT_QUERY).toContain('?t IN (')
		expect(INSTANCE_COUNT_QUERY).toContain('?t NOT IN (')
		// owl:Class must be excluded from the instance count (it's a meta type)
		expect(INSTANCE_COUNT_QUERY).toContain('2002/07/owl#Class')
		// property characteristics are schema, not instances
		expect(INSTANCE_COUNT_QUERY).toContain('owl#FunctionalProperty')
		expect(INSTANCE_COUNT_QUERY).toContain('owl#SymmetricProperty')
	})

	it('class picker groups instances per domain class with counts', () => {
		expect(ABOX_CLASSES_QUERY).toContain('COUNT(DISTINCT ?s) AS ?count')
		expect(ABOX_CLASSES_QUERY).toContain('GROUP BY ?cls')
		expect(ABOX_CLASSES_QUERY).toContain('NOT IN (')
	})
})

describe('assembleProfile', () => {
	it('combines counts + classes into a profile with the detected mode', () => {
		const p = assembleProfile(10, 4000, [
			{ iri: 'http://ex/Person', label: 'Person', instances: 4000 },
		])
		expect(p.mode).toBe('mixed')
		expect(p.schemaCount).toBe(10)
		expect(p.instanceCount).toBe(4000)
		expect(p.classes[0]).toEqual({ iri: 'http://ex/Person', label: 'Person', instances: 4000 })
	})
})

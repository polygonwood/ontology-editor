import { describe, expect, it } from 'vitest'
import type { OntologyView } from '@/types/ontology'
import { shouldAutoRender, viewHasFilter } from './view-policy'

const view = (patch: Partial<OntologyView> = {}): OntologyView => ({
	id: 'c',
	name: 'c',
	prefixes: [],
	classes: [],
	properties: [],
	relations: [],
	relationMode: 'has',
	text: '',
	limit: 500,
	...patch,
})

describe('viewHasFilter', () => {
	it('is false for an empty view', () => {
		expect(viewHasFilter(view())).toBe(false)
	})
	it('is true when a class / relation / namespace / text filter is set', () => {
		expect(viewHasFilter(view({ classes: ['http://ex/Person'] }))).toBe(true)
		expect(viewHasFilter(view({ relations: ['http://ex/knows'] }))).toBe(true)
		expect(viewHasFilter(view({ prefixes: ['http://ex/'] }))).toBe(true)
		expect(viewHasFilter(view({ text: 'alice' }))).toBe(true)
		expect(viewHasFilter(view({ text: '   ' }))).toBe(false)
	})
})

describe('shouldAutoRender', () => {
	it('always renders T-Box / empty datasets (they are small)', () => {
		expect(shouldAutoRender('tbox', 0, view())).toBe(true)
		expect(shouldAutoRender('empty', 0, view())).toBe(true)
	})
	it('renders small A-Box/mixed datasets without a filter', () => {
		expect(shouldAutoRender('abox', 500, view())).toBe(true)
		expect(shouldAutoRender('mixed', 1000, view())).toBe(true)
	})
	it('requires a filter before rendering a large A-Box', () => {
		expect(shouldAutoRender('abox', 50_000, view())).toBe(false)
		expect(shouldAutoRender('abox', 50_000, view({ classes: ['http://ex/Person'] }))).toBe(true)
		expect(shouldAutoRender('mixed', 50_000, view({ text: 'alice' }))).toBe(true)
	})
})

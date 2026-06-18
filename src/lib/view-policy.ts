import type { ContentMode } from '@/lib/rdf/profile'
import type { OntologyView } from '@/types/ontology'

/** Above this many instances, an unfiltered A-Box view is too large to dump onto the canvas. */
export const LARGE_INSTANCE_THRESHOLD = 2000

/** Whether the view narrows the dataset at all. */
export function viewHasFilter(view: OntologyView): boolean {
	return (
		view.classes.length > 0 ||
		view.relations.length > 0 ||
		view.prefixes.length > 0 ||
		view.text.trim().length > 0
	)
}

/**
 * Should the graph render automatically for this view?
 * T-Box (and empty) datasets are small — always render. Large A-Box/mixed datasets only render
 * once a filter narrows them, so we never try to paint tens of thousands of instances at once.
 */
export function shouldAutoRender(
	mode: ContentMode,
	instanceCount: number,
	view: OntologyView,
): boolean {
	if (mode === 'tbox' || mode === 'empty') return true
	if (instanceCount <= LARGE_INSTANCE_THRESHOLD) return true
	return viewHasFilter(view)
}

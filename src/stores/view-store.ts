import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { OntologyView } from '@/types/ontology'

export type LayoutName = 'fcose' | 'dagre' | 'concentric' | 'grid' | 'breadthfirst' | 'elk'

export function emptyView(): OntologyView {
	return {
		id: 'current',
		name: 'Untitled view',
		prefixes: [],
		classes: [],
		properties: [],
		relations: [],
		relationMode: 'has',
		text: '',
		limit: 500,
	}
}

interface ViewState {
	view: OntologyView
	saved: OntologyView[]
	layout: LayoutName
	spacing: number
	showBlankNodes: boolean
	setView: (patch: Partial<OntologyView>) => void
	resetView: () => void
	setLayout: (l: LayoutName) => void
	setSpacing: (n: number) => void
	setShowBlankNodes: (v: boolean) => void
	saveCurrent: (name: string) => void
	loadSaved: (id: string) => void
	deleteSaved: (id: string) => void
}

export const useViewStore = create<ViewState>()(
	persist(
		(set, get) => ({
			view: emptyView(),
			saved: [],
			layout: 'fcose',
			spacing: 1,
			showBlankNodes: false,
			setView: (patch) => set((s) => ({ view: { ...s.view, ...patch } })),
			resetView: () => set({ view: emptyView() }),
			setLayout: (layout) => set({ layout }),
			setSpacing: (spacing) => set({ spacing }),
			setShowBlankNodes: (showBlankNodes) => set({ showBlankNodes }),
			saveCurrent: (name) => {
				const id = `v_${name.replace(/\s+/g, '-').toLowerCase()}_${get().saved.length}`
				set((s) => ({ saved: [...s.saved, { ...s.view, id, name }] }))
			},
			loadSaved: (id) => {
				const found = get().saved.find((v) => v.id === id)
				if (found) set({ view: { ...found, id: 'current' } })
			},
			deleteSaved: (id) => set((s) => ({ saved: s.saved.filter((v) => v.id !== id) })),
		}),
		{ name: 'ontology-web:views' },
	),
)

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface SavedQuery {
	id: string
	name: string
	sparql: string
}

interface QueryState {
	/** The SPARQL currently in the editor (persisted across collapses/reloads). */
	draft: string
	saved: SavedQuery[]
	setDraft: (s: string) => void
	save: (name: string) => void
	load: (id: string) => void
	remove: (id: string) => void
}

export const useQueryStore = create<QueryState>()(
	persist(
		(set, get) => ({
			draft: '',
			saved: [],
			setDraft: (draft) => set({ draft }),
			save: (name) => {
				const id = `q_${name.replace(/\s+/g, '-').toLowerCase()}_${get().saved.length}`
				set((s) => ({ saved: [...s.saved, { id, name, sparql: s.draft }] }))
			},
			load: (id) => {
				const q = get().saved.find((x) => x.id === id)
				if (q) set({ draft: q.sparql })
			},
			remove: (id) => set((s) => ({ saved: s.saved.filter((x) => x.id !== id) })),
		}),
		{ name: 'ontology-web:queries' },
	),
)

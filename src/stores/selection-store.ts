import { create } from 'zustand'

interface SelectionState {
	/** IRI of the currently selected entity (node), or null. */
	selected: string | null
	/** When true, the canvas shows only the selected node + its 1-hop neighbors. */
	focus: boolean
	select: (iri: string | null) => void
	setFocus: (v: boolean) => void
}

export const useSelectionStore = create<SelectionState>((set) => ({
	selected: null,
	focus: false,
	select: (selected) => set({ selected }),
	setFocus: (focus) => set({ focus }),
}))

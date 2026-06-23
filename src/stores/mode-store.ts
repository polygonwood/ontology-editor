import { create } from 'zustand'
import type { ContentMode } from '@/lib/rdf/profile'

/** User override for the auto-detected content type. */
export type ModeOverride = 'auto' | 'tbox' | 'abox'

interface ModeState {
	override: ModeOverride
	setOverride: (o: ModeOverride) => void
}

export const useModeStore = create<ModeState>((set) => ({
	override: 'auto',
	setOverride: (override) => set({ override }),
}))

/** The mode in effect: the detected one unless the user forced a specific mode. */
export function effectiveMode(
	detected: ContentMode | undefined,
	override: ModeOverride,
): ContentMode {
	if (override !== 'auto') return override
	return detected ?? 'tbox'
}

/** A-Box-style UI (instance class picker + large-graph guard) applies when the effective mode is A-Box. */
export function isAboxView(detected: ContentMode | undefined, override: ModeOverride): boolean {
	return effectiveMode(detected, override) === 'abox'
}

declare module 'react-cytoscapejs' {
	import type cytoscape from 'cytoscape'
	import type { Component, CSSProperties } from 'react'

	export interface CytoscapeComponentProps {
		id?: string
		className?: string
		style?: CSSProperties
		elements: cytoscape.ElementDefinition[]
		stylesheet?: cytoscape.StylesheetJson
		layout?: cytoscape.LayoutOptions
		cy?: (cy: cytoscape.Core) => void
		zoom?: number
		pan?: cytoscape.Position
		minZoom?: number
		maxZoom?: number
		zoomingEnabled?: boolean
		userZoomingEnabled?: boolean
		panningEnabled?: boolean
		wheelSensitivity?: number
		boxSelectionEnabled?: boolean
		autoungrabify?: boolean
		autolock?: boolean
	}

	export default class CytoscapeComponent extends Component<CytoscapeComponentProps> {
		static normalizeElements(data: {
			nodes: cytoscape.ElementDefinition[]
			edges: cytoscape.ElementDefinition[]
		}): cytoscape.ElementDefinition[]
	}
}

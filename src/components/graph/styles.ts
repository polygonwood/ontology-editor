import type cytoscape from 'cytoscape'
import type { LayoutName } from '@/stores/view-store'

export const cyStylesheet: cytoscape.StylesheetStyle[] = [
	{
		selector: 'node',
		style: {
			'background-color': 'data(color)',
			label: 'data(label)',
			color: '#e6e9ef',
			'font-size': 9,
			'text-valign': 'center',
			'text-halign': 'center',
			'text-wrap': 'ellipsis',
			'text-max-width': '90px',
			'text-outline-color': '#0b0e14',
			'text-outline-width': 2,
			width: 26,
			height: 26,
			'border-width': 1,
			'border-color': '#0b0e14',
		},
	},
	{
		selector: 'node:selected',
		style: { 'border-width': 3, 'border-color': '#ffffff', width: 32, height: 32 },
	},
	{
		selector: 'edge',
		style: {
			width: 1,
			'line-color': '#394052',
			'line-opacity': 0.7,
			'target-arrow-color': '#5a6478',
			'target-arrow-shape': 'triangle',
			'arrow-scale': 0.7,
			'curve-style': 'bezier',
			label: 'data(label)',
			'font-size': 7,
			color: '#8b93a7',
			'text-rotation': 'autorotate',
			'text-background-color': '#0b0e14',
			'text-background-opacity': 0.7,
			'text-background-padding': '1px',
		},
	},
	{
		// collapsed union/intersection members — dashed + accent-colored so they stand out as derived
		selector: 'edge[?derived]',
		style: {
			'line-style': 'dashed',
			'line-color': '#b388ff',
			'line-opacity': 0.9,
			'target-arrow-color': '#b388ff',
			width: 1.5,
		},
	},
	{
		selector: 'edge:selected',
		style: { 'line-color': '#6aa9ff', 'target-arrow-color': '#6aa9ff', width: 2 },
	},
	{
		selector: '.faded',
		style: { opacity: 0.12 },
	},
]

export function layoutOptions(name: LayoutName): cytoscape.LayoutOptions {
	switch (name) {
		case 'dagre':
			return {
				name: 'dagre',
				rankDir: 'LR',
				nodeSep: 30,
				rankSep: 70,
				animate: true,
			} as cytoscape.LayoutOptions
		case 'concentric':
			return { name: 'concentric', animate: true, minNodeSpacing: 30 } as cytoscape.LayoutOptions
		case 'grid':
			return { name: 'grid', animate: true } as cytoscape.LayoutOptions
		default:
			return {
				name: 'fcose',
				quality: 'default',
				animate: true,
				randomize: true,
				nodeSeparation: 90,
				idealEdgeLength: 90,
			} as cytoscape.LayoutOptions
	}
}

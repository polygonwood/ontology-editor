import cytoscape from 'cytoscape'
// @ts-expect-error — no bundled types
import dagre from 'cytoscape-dagre'
// @ts-expect-error — no bundled types
import elk from 'cytoscape-elk'
// @ts-expect-error — no bundled types
import fcose from 'cytoscape-fcose'

let registered = false

/** Register layout extensions exactly once. */
export function registerCytoscape() {
	if (registered) return
	cytoscape.use(fcose)
	cytoscape.use(dagre)
	cytoscape.use(elk)
	registered = true
}

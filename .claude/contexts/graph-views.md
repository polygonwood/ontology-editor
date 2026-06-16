# Graph Views Context

Owner: routing for view filters, SPARQL CONSTRUCT builders, and Cytoscape rendering.
Not owned here: write paths or SHACL.

## Use When
- touching `src/components/graph/`, `src/components/views/`, `src/stores/view-store.ts`
- changing how an `OntologyView` filter compiles to SPARQL or maps to Cytoscape elements

## Read First
- `src/stores/view-store.ts` and `src/lib/sparql/builders.ts` (CONSTRUCT builder)
- `src/components/graph/` (GraphCanvas, styles)
- `src/lib/rdf/prefixes.ts` for prefix→color mapping

## Architecture Sections
- `4. Named graphs & IRI convention`
- `5. Data flow — read (views)`
- `9. File structure`

## Rules
- `.claude/rules/rdf-ontology.md`
- `.claude/rules/sparql-safety.md`

## Skip By Default
- editor and chat code unless the view feeds them

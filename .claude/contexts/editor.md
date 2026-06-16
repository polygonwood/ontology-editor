# Editor Context

Owner: routing for entity editing, SPARQL UPDATE builders, and SHACL feedback.
Not owned here: view filters or chat.

## Use When
- touching `src/components/editor/`, `src/lib/rdf/shacl.ts`, the UPDATE side of `src/lib/sparql/builders.ts`

## Read First
- `src/components/editor/` (EntityPanel, PropertyEditor, RelationEditor, ShaclBadges)
- `src/lib/sparql/builders.ts` (DELETE/INSERT builders) and `src/lib/api/hooks.ts`
- `src/lib/rdf/shacl.ts`
- example shapes: `../skerpa-memory/ontology/core/core.shapes.ttl` (read-only reference)

## Architecture Sections
- `6. Data flow — write (live SPARQL UPDATE)`
- `7. SHACL validation`
- `11. Critical rules`

## Rules
- `.claude/rules/sparql-safety.md`
- `.claude/rules/rdf-ontology.md`

## Skip By Default
- graph rendering internals unless the editor changes selection wiring

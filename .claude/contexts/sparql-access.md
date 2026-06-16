# SPARQL Access Context

Owner: routing for the BFF, the Fuseki client, and SPARQL passthrough.
Not owned here: how the frontend composes queries (see graph-views/editor).

## Use When
- touching `server/lib/fuseki.ts`, `server/routes/sparql.ts`, `server/lib/env.ts`

## Read First
- `server/index.ts`, `server/lib/env.ts`, `server/lib/fuseki.ts`
- `server/routes/sparql.ts`, `server/routes/datasets.ts`
- reference SPARQL patterns: `../skerpa-memory/memory/catalogs/sparql/search/entity_by_type.sparql`

## Architecture Sections
- `3. Process & ports`
- `4. Named graphs & IRI convention`
- `5. Data flow — read`
- `6. Data flow — write`

## Rules
- `.claude/rules/sparql-safety.md`
- `.claude/rules/context-discipline.md`

## Skip By Default
- frontend components unless changing the request/response contract

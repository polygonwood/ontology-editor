# Ingestion Context

Owner: routing for TTL upload, parsing, and loading into named graphs.
Not owned here: views, editing, or chat.

## Use When
- touching `src/components/ingest/`, `server/routes/upload.ts`, `src/lib/rdf/parse.ts`,
  `src/lib/rdf/prefixes.ts`

## Read First
- `server/routes/upload.ts` and `server/lib/fuseki.ts` (graph-store upload)
- `src/lib/rdf/parse.ts` (N3 parse + prefix extraction)
- `src/components/ingest/UploadDialog.tsx`
- sample data to test: `../skerpa-memory/ontology/business/business.ttl`

## Architecture Sections
- `4. Named graphs & IRI convention`
- `5. Data flow — read`

## Rules
- `.claude/rules/rdf-ontology.md`

## Skip By Default
- chat/agent code

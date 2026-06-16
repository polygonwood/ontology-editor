# Architecture

> Numbered sections so context packs (`.claude/contexts/`) can reference exact slices.

## 1. Overview
Ontology Web is a **local-first** tool to visualize and edit RDF ontologies + SHACL rules stored in
an **Apache Jena Fuseki** triplestore. It is a Vite/React SPA backed by a thin Node BFF that owns all
credentials and talks to Fuseki and the Anthropic API on the browser's behalf.

```
Browser (React SPA, :5173)
   │  fetch /api/*   (Vite dev-proxy → BFF)
   ▼
BFF (Hono, :8787)  ──SPARQL──▶  Fuseki (:3030, dataset: ontology_web)
   │
   └──Anthropic API (chat agent, server-side key)
```

## 2. Stack
| Layer | Technology |
|-------|-----------|
| Build | Vite 6 + React 19 + TypeScript (strict) |
| UI | Tailwind CSS v4 + small shadcn-style primitives + lucide-react |
| State | Zustand (selection/view/chat), TanStack Query (server data) |
| Forms | react-hook-form + Zod |
| Graph | Cytoscape.js + `cytoscape-fcose` / `cytoscape-dagre` |
| RDF | `n3` (parse/serialize Turtle), `rdf-validate-shacl` (SHACL) |
| BFF | Hono + `@hono/node-server`, run with `tsx` |
| Chat | Vercel AI SDK (`ai`) + `@ai-sdk/anthropic`, streaming + tool-calling |
| Lint | Biome |

## 3. Process & ports
- One `npm run dev` runs Vite (5173) and the BFF (8787) via `concurrently`.
- Vite proxies `/api/*` → BFF (`vite.config.ts`). No CORS needed in dev.
- Fuseki is **reused** (already running on :3030). We own only the `ontology_web` dataset.

## 4. Named graphs & IRI convention
- One **named graph per ontology module / uploaded file**, IRI `urn:ontology-web:graph:<name>`
  (e.g. `urn:ontology-web:graph:business`). The default graph is the union for read views.
- Entity IRIs are preserved verbatim from the source TTL (e.g. `https://skerpa.ai/ontology#Company`).
- Prefix handling lives in `src/lib/rdf/prefixes.ts`; a curated default map covers `rdf rdfs owl xsd
  sh skerpa shapes bridge ver` and is extended from each upload's `@prefix` lines.

## 5. Data flow — read (views)
1. A `OntologyView` (filter) in `view-store` compiles to a SPARQL `CONSTRUCT` (`lib/sparql/builders.ts`).
2. `useSparqlQuery` (TanStack Query) POSTs it to `/api/sparql`; the BFF forwards to Fuseki.
3. The triples are mapped to Cytoscape elements (`components/graph/`): IRI objects → edges,
   literals → node data shown in the editor.

## 6. Data flow — write (live SPARQL UPDATE)
1. The editor (`components/editor/`) or the chat agent produces a scoped change.
2. `lib/sparql/builders.ts` emits a `DELETE { ... } INSERT { ... } WHERE { ... }` over the entity IRI.
3. `/api/sparql` (update mode) forwards to Fuseki `/ontology_web/update`.
4. On success, the relevant TanStack queries are invalidated so canvas + editor refresh.

## 7. SHACL validation
- Shapes are uploaded like any TTL but tagged as a shapes graph.
- `lib/rdf/shacl.ts` runs `rdf-validate-shacl` against the focus entity's triples + the shapes graph;
  results (`ShaclResult[]`) render as inline badges in the editor. Validation is advisory — it does
  not block writes (live-update model, ADR-004), but violations are surfaced prominently.

## 8. Chat agent
- `server/lib/agent.ts`: `streamText` (Anthropic) with tools in `server/lib/tools.ts`
  (`sparqlQuery`, `sparqlUpdate`, `createEntity`, `setProperty`, `addRelation`, `loadView`,
  `validateShacl`). `/api/chat` streams SSE; `components/chat/useChatStream.ts` parses it.
- Mutating tool results return the affected IRIs so the client invalidates the right queries.

## 9. File structure
```
server/                BFF — owns credentials
  index.ts             Hono app + route mounting
  lib/{env,fuseki,sparql,agent,tools}.ts
  routes/{sparql,upload,datasets,chat}.ts
src/
  components/{graph,views,editor,ingest,chat,ui}/
  lib/{rdf,sparql,api}/
  stores/{graph,selection,view,chat}-store.ts
  types/ontology.ts    shared FE/BFF types
scripts/setup-fuseki.mjs   idempotent dataset provisioning
```

## 10. Environment
All config via `.env` (see `.env.example`): `FUSEKI_URL`, `FUSEKI_DATASET`, `FUSEKI_USER`,
`FUSEKI_PASSWORD`, `BFF_PORT`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`. Only `BFF_PORT` is read by
Vite; everything else is BFF-only.

## 11. Critical rules
- Credentials never reach the browser; the frontend only knows `/api/*`.
- Writes only to `ontology_web`, only via SPARQL UPDATE, always entity-scoped.
- Large-graph guard: views carry a `limit`; full unfiltered renders require explicit confirmation.
- See `CONSTITUTION.md` for precedence and `docs/architecture/adr-index.md` for decisions.

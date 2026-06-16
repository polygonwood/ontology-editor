# Ontology Web — Agent Instructions

> Give the agent a map, not a manual. Read the docs this points to before writing code.

## Project
A local-first app to **visualize and edit RDF ontologies + SHACL rules** in a reused Fuseki
triplestore, with a conversational editing agent. Vite/React SPA + thin Hono BFF.

## Read order
1. `CONSTITUTION.md` — precedence + the hard safety rules (credentials, dedicated dataset).
2. `SESSION.md` — pick the context pack for your task.
3. The named context pack in `.claude/contexts/` → it tells you which `ARCHITECTURE.md` sections
   and which files to read.

## Architecture & decisions
- [ARCHITECTURE.md](ARCHITECTURE.md) — stack, data flow, named graphs, file structure (numbered).
- [docs/architecture/adr-index.md](docs/architecture/adr-index.md) — accepted decisions.

## Commands
```
npm install
npm run setup:fuseki   # create the dedicated ontology_web dataset (needs .env creds)
npm run dev            # Vite (:5173) + BFF (:8787)
npm run lint           # biome
npm run typecheck      # tsc --noEmit
```

## Hard rules (see CONSTITUTION.md §Safety)
- Credentials (`ANTHROPIC_API_KEY`, Fuseki auth) live only in `server/`. Never expose to the browser.
- Never harvest secrets from sibling projects' `.env`. Use this app's own `.env`.
- Write only to the `ontology_web` dataset, only via entity-scoped SPARQL UPDATE.

## Conventions
- Mirror `skerpa-webapp` for UI/state patterns (Zustand stores, TanStack Query, shadcn-style).
- Biome formatting: tabs, width 100, single quotes, no semicolons.
- Path alias `@/*` → `src/*`.

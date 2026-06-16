# Session Router

Owner: startup routing and task-to-context mapping.
Not owned here: repo-wide policy (`CONSTITUTION.md`), architecture truth (`ARCHITECTURE.md`).

Read this once per task. Do not reread unless the task scope changes.

## Repo Snapshot
- Frontend SPA under `src/`. BFF under `server/`. Both run via `npm run dev`.
- Fuseki is reused on :3030; this app owns only the `ontology_web` dataset.
- Architecture authority: `ARCHITECTURE.md` (numbered sections) + accepted ADRs.

## Default Startup Flow
1. Identify the exact task boundary.
2. Choose one context pack from `.claude/contexts/`.
3. Inspect the relevant code and SPARQL first.
4. Read only the `ARCHITECTURE.md` sections that context pack names.
5. Load rules/skills only when the task requires them.

## Task Routing

### Graph views / visualization
- Context pack: `.claude/contexts/graph-views.md`
- Architecture sections: `4`, `5`, `9`

### Entity editing / SPARQL writes / SHACL
- Context pack: `.claude/contexts/editor.md`
- Architecture sections: `6`, `7`, `11`

### SPARQL access / BFF / Fuseki
- Context pack: `.claude/contexts/sparql-access.md`
- Architecture sections: `3`, `4`, `5`, `6`

### Upload / ingestion of TTL
- Context pack: `.claude/contexts/ingestion.md`
- Architecture sections: `4`, `5`

### Conversational agent
- Context pack: `.claude/contexts/chat-agent.md`
- Architecture sections: `8`, `6`, `11`

## Current State
- M0 scaffold + governance + Fuseki provisioning: done.
- M1 BFF/SPARQL/upload: done. M2 graph views: done. M3 editor + SHACL: done. M4 chat agent: done.
- `tsc -b`, `biome check`, and `vite build` all pass; SHACL validation verified at runtime.
- To run end-to-end the user must fill `.env`: `FUSEKI_PASSWORD` (then `npm run setup:fuseki`) and
  `ANTHROPIC_API_KEY` (to enable the chat agent). Both surfaces degrade gracefully when unset.

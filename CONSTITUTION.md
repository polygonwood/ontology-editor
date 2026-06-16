# Ontology Web — AI Constitution

## Purpose
Governing principles for AI-assisted work in this repository. Resolves ambiguity across
`CLAUDE.md`, `AGENTS.md`, `SESSION.md`, ADRs, architecture, context packs, and rules.

## Objectives
In order, optimize for:
1. Correctness — edits to the ontology must produce valid RDF and respect SHACL shapes.
2. Alignment with accepted ADRs and `ARCHITECTURE.md`.
3. Smallest coherent change that fully solves the task.
4. Maintainability and clarity over cleverness.
5. Reuse of existing patterns (and the sibling `skerpa-webapp` / `skerpa-memory` conventions)
   before introducing new abstractions.

## Precedence
When multiple instructions apply, use this order:
1. `CONSTITUTION.md`
2. Accepted ADRs (`docs/architecture/adr/`) and relevant sections of `ARCHITECTURE.md`
3. Durable entrypoints and rules (`AGENTS.md`, `.claude/rules/`)
4. Context packs (`.claude/contexts/`), skills, and commands
5. `SESSION.md`
6. Local convenience, inferred preference, or momentum

`SESSION.md` is temporary bootstrap context. It must not silently override permanent policy.

## Reading Discipline
- Read only the material needed for the current task; start from `SESSION.md` routing.
- Read only the architecture sections a context pack names, not the whole file.
- Inspect the target code and the affected SPARQL/RDF before changing it.
- Do not pull large generated ontologies (e.g. `d3fend.ttl`, 51k lines) into context.

## Scope Discipline
- Make the smallest valid change that completely solves the requested problem.
- Prefer focused edits over broad refactors unless the task is a refactor.
- New dependencies require a reason recorded in an ADR.

## Safety Discipline (this app's hard rules)
- **Never** ship the `ANTHROPIC_API_KEY` or Fuseki credentials to the browser. They live only in
  the BFF (`server/`). The frontend talks to Fuseki exclusively through `/api/*`.
- **Never** harvest secrets from sibling projects' `.env` files. Credentials come from this app's
  own `.env` (see `.env.example`), provided by the user.
- All writes go to the **dedicated** `ontology_web` dataset. Never write to other datasets
  (e.g. `ontocast`) on the shared Fuseki server.
- SPARQL UPDATE is the only write path (ADR-004). Scope every `DELETE`/`INSERT` to the entity
  being edited; never issue an unbounded `DELETE WHERE` without a confirmed user intent.

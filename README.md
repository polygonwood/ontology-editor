# Ontology Web

A local-first web app to **visualize, edit, and converse with RDF ontologies and SHACL rules**
stored in an [Apache Jena Fuseki](https://jena.apache.org/documentation/fuseki2/) triplestore.

It handles both **T-Box** (the model — classes, properties, SHACL shapes) and **A-Box** (the
instance data), auto-detecting which it's looking at and adapting the filters accordingly:

- **Upload / store / export** Turtle (`.ttl`) into a dedicated Fuseki dataset.
- **Graph visualization** (Cytoscape) with filterable, savable *views* — by class, relation,
  namespace, or label search — plus class-level aggregation for large A-Boxes.
- **Entity editor** — inspect and edit an entity's properties and relations, create new T-Box
  entities (classes / properties), delete entities, and see live **SHACL validation**.
- **SPARQL panel** — run ad-hoc `SELECT`/`CONSTRUCT` queries, save and reload them, or start from
  the query behind the current view.
- **Conversational agent** — a chat assistant (Anthropic Claude) that can query and safely mutate
  the ontology through scoped, entity-level SPARQL.

## T-Box vs A-Box

The app treats two layers of a knowledge graph differently:

- **T-Box** — the *model*: class and property definitions (`owl:Class`, `owl:ObjectProperty`, …) and
  SHACL shapes. This is the schema you author.
- **A-Box** — the *data*: individuals (instances) typed by the model's classes. This is usually much
  larger.

**Automatic detection.** On connect, the BFF *profiles* the dataset by counting schema definitions
vs. instances and classifies it (`src/lib/rdf/profile.ts`):

| Detected mode | Condition                              |
| ------------- | -------------------------------------- |
| `empty`       | no triples                             |
| `tbox`        | schema definitions, **no** instances   |
| `abox`        | instances, **no** schema definitions    |
| `mixed`       | both a schema and instances of it       |

The header shows the detected mode and the schema/instance counts. If detection isn't what you want
(e.g. a `mixed` dataset where you only want to work on the model), override it in **Settings →
Content type**: *Auto-detect* (default), *T-Box (model)*, or *A-Box (data)*.

**Why it matters — the UI adapts to the effective mode:**

- **T-Box view:** nodes are classes/properties; filters target the model; you get **New entity**
  (create a class/property) and **Hide schema scaffolding** (drop `owl:Class`/`rdf:type` clutter).
- **A-Box view:** nodes are individuals; filters are class-membership, label search, and relations;
  you get **Aggregate by class** (a class-level overview of relation volume).
- **Large A-Box guard:** above ~2000 instances the full graph is *not* auto-rendered — pick a class,
  a label search, or a relation to render a slice (or use **Aggregate**). T-Box always renders in
  full.

## Architecture

```
Browser  ──►  Vite + React SPA  (:5273)
                   │  /api/*  (dev proxy)
                   ▼
              Hono BFF         (:8787)   ← holds Fuseki + Anthropic credentials
                   │
                   ▼
              Apache Jena Fuseki (:3030)  ← dataset: ontology_web
```

A thin **BFF (Backend-For-Frontend)** is used so that Fuseki credentials and the
`ANTHROPIC_API_KEY` never reach the browser, and to avoid CORS against Fuseki. In dev, Vite proxies
`/api/*` to the BFF and a single `npm run dev` runs both.

**Stack:** Vite 6 · React 19 · TypeScript (strict) · Tailwind v4 · Zustand + TanStack Query ·
Cytoscape.js · N3.js · rdf-validate-shacl · Hono · Vercel AI SDK + `@ai-sdk/anthropic` · Biome ·
Vitest.

## Dependency: Fuseki

The app does **not** bundle a triplestore — it talks to a running Fuseki over HTTP (SPARQL
query/update + the Graph Store Protocol). Tested against **Apache Jena Fuseki 5.2.0**.

- All writes target a single **dedicated dataset** (default `ontology_web`) — never a shared one.
- Writes are entity-scoped SPARQL `UPDATE`s only (no unbounded deletes).
- Don't have Fuseki yet? Download it from
  [jena.apache.org/download](https://jena.apache.org/download/) and start it, e.g.:
  ```bash
  ./fuseki-server   # serves on http://localhost:3030
  ```
  Note the admin user/password you configure — the app needs them.

## Setup

**Prerequisites:** Node.js 20+, a running Fuseki (see above).

```bash
# 1. Install dependencies
npm install

# 2. Configure connection + secrets
cp .env.example .env
#    then edit .env — set at least FUSEKI_PASSWORD (and ANTHROPIC_API_KEY for chat)

# 3. Provision the dedicated dataset on Fuseki (idempotent; won't touch other datasets)
npm run setup:fuseki

# 4. Run the app (frontend + BFF together)
npm run dev
```

Open **http://localhost:5273**.

### Environment variables (`.env`)

| Variable            | Default                  | Purpose                                                        |
| ------------------- | ------------------------ | -------------------------------------------------------------- |
| `FUSEKI_URL`        | `http://localhost:3030`  | Fuseki base URL                                                |
| `FUSEKI_DATASET`    | `ontology_web`           | Dedicated dataset for this app                                 |
| `FUSEKI_USER`       | `admin`                  | Fuseki admin user                                              |
| `FUSEKI_PASSWORD`   | _(empty)_                | Fuseki admin password — **required** for writes               |
| `FUSEKI_GRAPH`      | _(empty)_                | Optional named graph; empty = the dataset's default graph      |
| `BFF_PORT`          | `8787`                   | BFF port                                                       |
| `ANTHROPIC_API_KEY` | _(empty)_                | Server-side key for the chat agent (never sent to the browser) |
| `ANTHROPIC_MODEL`   | `claude-opus-4-8`        | Model id for the chat agent                                    |

These are defaults; the connection (URL / dataset / graph / credentials) can also be changed at
runtime in the app's **Settings** panel. Set `WEB_PORT` to override the frontend port (default
`5273`).

## Getting started (mini manual)

1. **Connect.** Open the app, click the **Settings** (gear) button. Pick an existing dataset from
   the dropdown or choose **"Create new"** to provision one, confirm the Fuseki URL/credentials, and
   **Save & connect**. The header shows the live connection and the detected content type
   (T-Box / A-Box).

2. **Load an ontology.** Use **Upload .ttl** (left panel) to load a Turtle file. Data goes into the
   dataset's default graph; tick **"Load as SHACL shapes graph"** to load `*.shapes.ttl` into a
   dedicated shapes graph instead.

3. **Explore the graph.** The center canvas renders the current *view*. In the left **View builder**
   you can filter by class, relation (predicate), namespace, or label text; change layout/spacing;
   and toggle options like **Hide schema scaffolding** (T-Box: hides `owl:Class`/`rdf:type` clutter)
   or **Aggregate by class** (A-Box overview). Save useful views for later.

4. **Inspect & edit.** Click a node to open the **Editor** (right). View/edit its properties and
   relations, add a relation (with predicate + target-class pickers), delete the entity, or — in
   T-Box mode — use **New entity** (left panel) to create a class or property. SHACL violations show
   inline.

5. **Query.** Open the **Query** panel for ad-hoc SPARQL — run `SELECT`/`CONSTRUCT`, save queries,
   or start from the query behind the current view.

6. **Chat.** Open the **Chat** panel to ask the agent to find or modify things in the ontology; its
   edits are scoped SPARQL updates and the canvas/editor refresh live. (Requires `ANTHROPIC_API_KEY`.)

## Scripts

| Command               | Description                                              |
| --------------------- | -------------------------------------------------------- |
| `npm run dev`         | Run frontend (:5273) + BFF (:8787) together              |
| `npm run setup:fuseki`| Idempotently create the dedicated dataset on Fuseki      |
| `npm run build`       | Type-check and build for production                      |
| `npm run preview`     | Preview the production build                             |
| `npm test`            | Run the unit tests (Vitest)                              |
| `npm run typecheck`   | `tsc -b`                                                 |
| `npm run lint`        | Biome check (`lint:fix` to autofix, `format` to format)  |

## Notes

- Entity IRIs are preserved verbatim from the source Turtle; the app never rewrites them.
- App-internal named graphs use the `urn:ontology-web:graph:<name>` scheme, distinct from entity IRIs.
- Architecture decisions are recorded under `docs/architecture/adr/`.

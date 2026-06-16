# SPARQL Safety

- All writes target the `ontology_web` dataset only. Never construct an update against another dataset.
- Every UPDATE must be entity-scoped. Use `DELETE { <iri> ?p ?o } INSERT { ... } WHERE { ... }` bound
  to a specific subject IRI. Never emit an unbounded `DELETE WHERE { ?s ?p ?o }` or `CLEAR ALL`.
- Escape/encode all IRIs and literals when building queries; never string-concatenate raw user input
  into a query body. Use the builders in `src/lib/sparql/builders.ts`.
- Read views use `CONSTRUCT`/`SELECT` with a `LIMIT` from the view's `limit` field.
- The chat agent's `sparqlUpdate` tool is held to the same scoping rule; reject unscoped deletes.
- `DROP GRAPH` is allowed only for re-uploading a specific named graph (ingestion), never the default.

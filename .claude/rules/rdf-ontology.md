# RDF & Ontology Conventions

- Entity IRIs are preserved verbatim from source TTL. Never rewrite or normalize them.
- App-internal named graphs use `urn:ontology-web:graph:<name>`; keep this distinct from entity IRIs.
- Maintain the curated prefix map in `src/lib/rdf/prefixes.ts`; extend it from each upload's
  `@prefix` declarations rather than hardcoding per feature.
- Common prefixes in this domain: `skerpa: https://skerpa.ai/ontology#`,
  `shapes: https://skerpa.ai/shapes/...#`, `bridge:`, `ver:`, plus `rdf rdfs owl xsd sh`.
- Labels: read `rdfs:label` first, fall back to `skos:prefLabel`, then the IRI local name.
- Literals carry datatype/lang; preserve them on round-trip (don't coerce typed literals to strings).
- SHACL shapes live in their own graphs; surface `sh:message` and `sh:severity` verbatim to the user.

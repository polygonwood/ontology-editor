# Context Discipline

- read only the files and architecture sections needed for the task
- prefer targeted grep and test runs over broad scans
- do not pull large ontologies (e.g. `d3fend.ttl`) or generated artifacts into context
- do not reread `AGENTS.md`, `CONSTITUTION.md`, or `SESSION.md` during the same task unless scope changes
- when the task scope changes, load the new context pack and only the delta docs it points to
- sibling repos (`skerpa-webapp`, `skerpa-memory`) are read-only references for patterns and sample
  ontologies — never edit them and never read their `.env` files

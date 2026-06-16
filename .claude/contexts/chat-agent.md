# Chat Agent Context

Owner: routing for the conversational agent and its tools.
Not owned here: the SPARQL builders the tools call (see editor/graph-views).

## Use When
- touching `server/lib/agent.ts`, `server/lib/tools.ts`, `server/routes/chat.ts`,
  `src/components/chat/`

## Read First
- `server/lib/agent.ts`, `server/lib/tools.ts`, `server/routes/chat.ts`
- `src/components/chat/ChatPanel.tsx`, `src/components/chat/useChatStream.ts`
- SSE client reference: `../skerpa-webapp/src/lib/agents/browser-chat.ts`
- the `claude-api` skill before touching model ids or AI SDK calls

## Architecture Sections
- `8. Chat agent`
- `6. Data flow — write`
- `11. Critical rules`

## Rules
- `.claude/rules/sparql-safety.md`
- `.claude/rules/context-discipline.md`

## Notes
- Tools that mutate must return affected IRIs so the client invalidates the right queries.
- The API key is server-side only; never thread it toward the client.

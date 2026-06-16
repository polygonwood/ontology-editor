import { createAnthropic } from '@ai-sdk/anthropic'
import { type ModelMessage, stepCountIs, streamText } from 'ai'
import { getConfig } from './config'
import { env } from './env'
import { buildTools, type MutationLog } from './tools'

const anthropic = createAnthropic({ apiKey: env.anthropicApiKey })

const systemPrompt = () => `You are an ontology editing assistant for an RDF + SHACL knowledge graph
stored in a Fuseki triplestore (dataset "${getConfig().dataset}"). You help the user explore and edit
the ontology through conversation.

Guidelines:
- Inspect before you change: use sparqlQuery to find exact IRIs, classes, and predicates before mutating.
- Use full IRIs in tools (e.g. http://www.w3.org/2000/01/rdf-schema#label), not prefixed names.
- Common prefixes: rdf: http://www.w3.org/1999/02/22-rdf-syntax-ns# , rdfs: http://www.w3.org/2000/01/rdf-schema# ,
  owl: http://www.w3.org/2002/07/owl# , sh: http://www.w3.org/ns/shacl# , skerpa: https://skerpa.ai/ontology# .
- Every edit must be scoped to a specific entity. Never delete the whole graph.
- After a meaningful change, you may call validateShacl to report any constraint violations.
- Be concise. Confirm what you changed and surface any SHACL violations you find.`

export interface ChatMessage {
	role: 'user' | 'assistant'
	content: string
}

/** Stream an agent turn. Returns the streamText result plus the mutation log. */
export function runAgent(messages: ChatMessage[]) {
	const log: MutationLog = { mutated: false, touched: new Set() }
	const result = streamText({
		model: anthropic(env.anthropicModel),
		system: systemPrompt(),
		messages: messages as ModelMessage[],
		tools: buildTools(log),
		stopWhen: stepCountIs(10),
	})
	return { result, log }
}

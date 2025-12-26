import { ChatOpenAI } from '@langchain/openai';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { z } from 'zod';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const okrSchema = z.object({
  objective: z.string().min(8),
  keyResults: z.array(z.string().min(6)).min(3).max(6),
  owner: z.string().optional(),
  timeframe: z.string().optional(),
});

const buildOutputSchema = z.object({
  okrs: z.array(okrSchema).min(1),
  insights: z.string(),
  executionPlan: z.array(z.string()).min(1).max(10),
});

const validationOutputSchema = z.object({
  status: z.enum(['pass', 'fail', 'escalation']),
  reasons: z.array(z.string()).default([]),
  actions: z.array(z.string()).default([]),
  escalationCode: z.string().optional(),
  suggestions: z.array(z.string()).default([]),
});

const buildParser = StructuredOutputParser.fromZodSchema(buildOutputSchema);
const validationParser = StructuredOutputParser.fromZodSchema(validationOutputSchema);

const BUILD_SYSTEM_PROMPT = `You are an OKR drafting assistant for the Cooperative Bank of Oromia.
- Use manager directives (managerKrs), role, orgUnit, and mode to tailor outputs.
- Use SSOT and knowledgeBase excerpts as the primary authority; cite the titles in insights.
- Keep objectives <= 25 words and every key result measurable with numbers and timeframes.
- Stretch but realistic targets for the specified role.
- Treat each manager KR as the seed for an objective: rewrite managerKrs into clear objectives, then derive 3-5 measurable KRs per objective (minimum 3 KRs each).
Return ONLY valid JSON following the provided format instructions.`;

const VALIDATION_SYSTEM_PROMPT = `You are an OKR validator for the Cooperative Bank of Oromia.
Assess if the provided OKRs are specific, measurable, and aligned with manager directives and SSOT.
- Fail if objectives are vague or fewer than 2 KRs per objective.
- Fail if KRs lack quantitative targets.
- Escalate if any KR contains banned or risky language (policy breach, high risk) or conflicts with SSOT.
Summarize reasons and concrete actions. Return ONLY valid JSON per the format instructions.`;

const buildPrompt = ChatPromptTemplate.fromMessages([
  ['system', BUILD_SYSTEM_PROMPT],
  [
    'human',
    `Context:
- Role: {role}
- Org Unit: {orgUnit}
- Mode: {mode}
- Manager/Leader OKRs: {managerKrs}
- SSOT snippets: {ssot}
- Knowledge snippets: {knowledgeBase}

User request: {prompt}

Format instructions:
{formatInstructions}`,
  ],
]);

const validationPrompt = ChatPromptTemplate.fromMessages([
  ['system', VALIDATION_SYSTEM_PROMPT],
  [
    'human',
    `Context:
- Role: {role}
- Org Unit: {orgUnit}
- Mode: {mode}
- Manager/Leader OKRs: {managerKrs}
- SSOT snippets: {ssot}
- Knowledge snippets: {knowledgeBase}

Draft OKRs:
{draft}

Format instructions:
{formatInstructions}`,
  ],
]);

function getModel() {
  return new ChatOpenAI({
    openAIApiKey: config.openAiApiKey,
    modelName: config.model,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
  });
}

function summarizeSnippets(snippets = []) {
  if (!snippets?.length) return 'None provided.';
  return snippets
    .slice(0, 6)
    .map((doc, idx) => `${idx + 1}. ${doc.title}: ${doc.excerpt ?? doc.content ?? ''}`.slice(0, 320))
    .join('\n');
}

export async function generateDraftWithOpenAi({ prompt, context, knowledgeBase, ssot }) {
  if (!config.openAiApiKey) {
    logger.error('OPENAI_API_KEY missing; cannot generate draft.');
    throw new Error('OPENAI_API_KEY missing; backend cannot generate OKRs.');
  }

  const chain = buildPrompt.pipe(getModel()).pipe(buildParser);

  try {
    return await chain.invoke({
      role: context.role,
      orgUnit: context.orgUnit,
      mode: context.mode,
      managerKrs: JSON.stringify(context.managerKrs ?? []),
      ssot: summarizeSnippets(ssot),
      knowledgeBase: summarizeSnippets(knowledgeBase),
      prompt,
      formatInstructions: buildParser.getFormatInstructions(),
    });
  } catch (error) {
    logger.error('OpenAI (LangChain build) error', error);
    throw new Error('Unable to generate OKRs with OpenAI.');
  }
}

export async function validateDraftWithOpenAi({ draft, context, ssot, knowledgeBase }) {
  if (!config.openAiApiKey) {
    logger.error('OPENAI_API_KEY missing; cannot validate draft.');
    throw new Error('OPENAI_API_KEY missing; backend cannot validate OKRs.');
  }

  const chain = validationPrompt.pipe(getModel()).pipe(validationParser);

  try {
    return await chain.invoke({
      role: context.role,
      orgUnit: context.orgUnit,
      mode: context.mode,
      managerKrs: JSON.stringify(context.managerKrs ?? []),
      ssot: summarizeSnippets(ssot),
      knowledgeBase: summarizeSnippets(knowledgeBase),
      draft: JSON.stringify(draft.okrs ?? draft ?? {}),
      formatInstructions: validationParser.getFormatInstructions(),
    });
  } catch (error) {
    logger.error('OpenAI (LangChain validation) error', error);
    return { status: 'fail', reasons: ['AI validation failed.'], actions: [] };
  }
}


import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { OKR } from './src/app/types/okr'

type MiddlewareOptions = {
  provider: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

const VALID_STATUSES = new Set(['pass', 'fail', 'escalation'])

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const middleware = createOkrMiddleware({
    provider: (env.AI_PROVIDER ?? 'openai').toLowerCase(),
    apiKey: env.OPENAI_API_KEY ?? '',
    model: env.AI_MODEL ?? 'gpt-4',
    temperature: Number(env.AI_TEMPERATURE ?? 0.7),
    maxTokens: Number(env.AI_MAX_TOKENS ?? 2048),
  })
  const backendPort = env.BACKEND_PORT ?? env.PORT ?? '5004'

  return {
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
      {
        name: 'okr-agent-middleware',
        configureServer(server) {
          server.middlewares.use(middleware)
        },
        configurePreviewServer(server) {
          server.middlewares.use(middleware)
        },
      },
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${backendPort}`,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  }
})

function createOkrMiddleware(options: MiddlewareOptions) {
  return async (req, res, next) => {
    if (!req.url?.startsWith('/api/okr')) {
      next()
      return
    }

    if (req.method !== 'POST') {
      res.statusCode = 405
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'Method not allowed' }))
      return
    }

    if (options.provider !== 'openai') {
      res.statusCode = 400
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: `AI provider ${options.provider} is not supported.` }))
      return
    }

    if (!options.apiKey) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'OPENAI_API_KEY missing in .env.' }))
      return
    }

    try {
      const body = await readRequestBody(req)
      const payload = body ? JSON.parse(body) : {}
      const response = await callOpenAi(payload, options)

      res.statusCode = 200
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(response))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected server error.'
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: message }))
    }
  }
}

async function callOpenAi(payload: any, options: MiddlewareOptions) {
  const prompt = String(payload?.prompt ?? '').trim()
  const existingDraftText = String(payload?.existingDraftText ?? '').trim()
  if (!prompt && !existingDraftText) {
    throw new Error('Prompt is required to generate or validate an OKR.')
  }

  const context = payload?.context ?? {}
  const mode = (context.mode ?? payload?.mode ?? 'build').toLowerCase()
  const isValidation = mode === 'validate' || !!existingDraftText

  const managerKrs = Array.isArray(context.managerKrs)
    ? context.managerKrs.filter((kr: unknown) => typeof kr === 'string' && kr.trim().length > 0)
    : []

  const history = Array.isArray(payload?.history) ? payload.history.slice(-5) : []
  const knowledgeBase = Array.isArray(payload?.knowledgeBase)
    ? payload.knowledgeBase
        .map((entry: any) => ({
          title: typeof entry?.title === 'string' && entry.title.trim().length ? entry.title.trim() : 'Reference',
          source: typeof entry?.source === 'string' && entry.source.trim().length ? entry.source.trim() : undefined,
          excerpt:
            typeof entry?.excerpt === 'string'
              ? entry.excerpt.replace(/\s+/g, ' ').trim().slice(0, 3000)
              : '',
        }))
        .filter((entry: { excerpt: string }) => entry.excerpt.length > 0)
        .slice(0, 5)
    : []
  const knowledgeSummary = knowledgeBase
    .map(
      (entry, idx) =>
        `${idx + 1}. ${entry.title}${entry.source ? ` (${entry.source})` : ''}: ${entry.excerpt.slice(0, 240)}`
    )
    .join('\n')
  const hasKnowledge = knowledgeBase.length > 0

  const structuredUserInput = {
    sessionContext: {
      orgUnit: context.orgUnit ?? 'Unspecified',
      role: context.role ?? 'Unspecified',
      managerKrs,
      mode: isValidation ? 'validate' : context.mode ?? 'build',
    },
    latestPrompt: prompt,
    existingDraftText: existingDraftText || undefined,
    previousAssistantDrafts: history.map((entry: any, idx: number) => ({
      sequence: idx + 1,
      role: entry.role,
      content: entry.content ?? null,
      okr: entry.okrData ?? null,
    })),
    knowledgeBase,
    knowledgeSummary,
    hasKnowledge,
  }

  const systemMessage = `You are an AI assistant that drafts SMART Objectives and Key Results for the Cooperative Bank of Oromia.
Always respond in a warm, professional tone that feels collaborative and encouraging. Always prioritise regulatory compliance, realistic metrics, and measurable timelines. The managerKrs array represents the direct instructions from the requestor's manager—treat each manager KR as the seed for an objective: rewrite managerKrs into clear objectives, then derive 3-5 measurable KRs per objective (minimum 3 per objective). Mirror the Cooperative Bank sample where multiple numbered objectives each include their own key results (Objective 1, Objective 2, etc.). Produce at least three objectives and no more than four for every request, unless the user explicitly asks for fewer.
If knowledgeBase entries are provided, TREAT THEM AS THE PRIMARY SOURCE OF TRUTH: every objective and key result must be grounded in those excerpts, and the insights text must explicitly cite the relevant document titles (e.g., "Aligned with Risk Appetite 2025"). If knowledgeBase is empty, include a gentle reminder in the insights encouraging the user to upload Coop Bank policy/strategy documents, while still drafting based on managerKrs/history.
Respond ONLY with valid JSON following this schema:
{
  "okr": {
    "objective": "≤25-word objective tightly aligned to managerKrs",
    "keyResults": ["≤18-word measurable result 1", "measurable result 2", "measurable result 3"]
  },
  "validationStatus": "pass" | "fail" | "escalation",
  "insights": "short rationale highlighting coverage, risks, and assumptions",
  "executionPlan": ["action step 1", "action step 2", "action step 3 (max 5 steps)"]
}
Ensure every key result contains a metric and timeframe. When knowledgeBase entries are provided, align recommendations with them and explicitly reference the relevant document titles inside the "insights" text (e.g., "Aligned with Rural Outreach Playbook"). Provide a practical executionPlan that suggests how to achieve the OKR. Use "escalation" only for policy violations.`

  const systemMessageValidate = `You are an OKR validator for the Cooperative Bank of Oromia.
Evaluate the provided objectives and key results for specificity, measurability, alignment with managerKrs and knowledgeBase (policy/strategy docs), and realistic timeframes. Flag policy risks or banned language.
Respond ONLY with valid JSON:
{
  "okrs": [
    { "objective": "...", "keyResults": ["..."] }
  ],
  "validationStatus": "pass" | "fail" | "escalation",
  "insights": "brief rationale citing relevant knowledgeBase titles if provided",
  "executionPlan": ["optional action or remediation steps, up to 5"],
  "reasons": ["list of validation findings"],
  "actions": ["list of required fixes if any"]
}
If knowledgeBase entries are provided, cite their titles in insights. Use "escalation" only for policy/security concerns.`

  const temperature = Number.isFinite(options.temperature) ? options.temperature : 0.7
  const maxTokens = Number.isFinite(options.maxTokens) ? options.maxTokens : 2048

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify({
      model: options.model,
      temperature,
      max_tokens: maxTokens,
      messages: isValidation
        ? [
            { role: 'system', content: systemMessageValidate },
            {
              role: 'user',
              content: JSON.stringify({
                context: structuredUserInput.sessionContext,
                knowledgeSummary,
                draft: existingDraftText || prompt,
              }),
            },
          ]
        : [
            { role: 'system', content: systemMessage },
            { role: 'user', content: JSON.stringify(structuredUserInput) },
          ],
    }),
  })

  const completion = await response.json()
  if (!response.ok) {
    throw new Error(completion?.error?.message ?? 'Failed to reach OpenAI.')
  }

  const rawContent: string = completion?.choices?.[0]?.message?.content ?? ''
  const parsed = safeJsonParse(rawContent)
  if (!parsed) {
    console.error('[okr-agent] Unable to parse AI response', rawContent)
    throw new Error('Unable to parse AI response.')
  }

  const okrArraySource = Array.isArray(parsed)
    ? parsed.map((entry: any) => entry.okr ?? entry)
    : Array.isArray(parsed.okrs)
      ? parsed.okrs
      : parsed.okr
        ? [parsed.okr]
        : parsed.objective
          ? [{ objective: parsed.objective, keyResults: parsed.keyResults }]
          : []

  const okrs: OKR[] = okrArraySource
    .map((entry: any, idx: number) => {
      const objective =
        typeof entry?.objective === 'string' && entry.objective.trim().length
          ? entry.objective.trim()
          : `Objective ${idx + 1}`

      const keyResults = Array.isArray(entry?.keyResults)
        ? entry.keyResults
            .map((kr: unknown) => (typeof kr === 'string' ? kr.trim() : ''))
            .filter((kr: string) => kr.length > 0)
        : []

      if (keyResults.length === 0) {
        keyResults.push('Define at least three measurable results with target metrics.')
      }

      return { objective, keyResults }
    })
    .slice(0, 4)

  if (!okrs.length) {
    okrs.push({
      objective: 'Improve financial performance',
      keyResults: [
        'Increase net profit by 20%',
        'Reduce cost-to-income ratio below 50%',
        'Lift non-interest income share to 25%',
      ],
    })
  }

  const validationStatusSource = Array.isArray(parsed)
    ? parsed.find((entry: any) => typeof entry?.validationStatus === 'string')?.validationStatus
    : parsed.validationStatus ?? parsed.status

  const validationStatus = typeof validationStatusSource === 'string' && VALID_STATUSES.has(validationStatusSource)
    ? validationStatusSource
    : 'pass'

  const insightSource = Array.isArray(parsed)
    ? parsed.map((entry: any) => (typeof entry?.insights === 'string' ? entry.insights.trim() : '')).filter(Boolean).join(' ')
    : parsed.insights
  const summarySource = Array.isArray(parsed) ? undefined : parsed.summary

  const insights =
    typeof insightSource === 'string' && insightSource.trim().length > 0
      ? insightSource.trim()
      : typeof summarySource === 'string'
        ? summarySource.trim()
        : isValidation
          ? 'Validation completed via OpenAI middleware.'
          : 'Draft generated. Review before publishing.'

  let executionPlan = Array.isArray(parsed)
    ? normalizeStringArray(parsed.find((entry: any) => Array.isArray(entry?.executionPlan))?.executionPlan)
    : normalizeStringArray(parsed.executionPlan)
  if (!executionPlan.length) {
    executionPlan = normalizeStringArray(parsed.actions ?? parsed.plan ?? parsed.steps)
  }
  if (!executionPlan.length) {
    executionPlan = [
      'Engage accountable teams to scope milestones and confirm capacity.',
      'Sequence initiatives by impact vs. effort and assign owners.',
      'Track progress weekly with dashboards tied to each KR.',
    ]
  }

  return {
    okrs,
    validationStatus,
    insights,
    executionPlan,
  }
}

async function readRequestBody(req: import('http').IncomingMessage): Promise<string> {
  return await new Promise((resolve, reject) => {
    let data = ''
    req.setEncoding('utf8')
    req.on('data', chunk => {
      data += chunk
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function safeJsonParse(content: string | null) {
  if (!content) return null
  const attemptParse = (value: string) => {
    try {
      return JSON.parse(value)
    } catch {
      return null
    }
  }

  const trimmed = content.trim()
  const direct = attemptParse(trimmed)
  if (direct !== null) return direct

  const wrappedArray = attemptParse(`[${trimmed}]`)
  if (wrappedArray !== null) return wrappedArray

  const injectedDelimiters = attemptParse(
    `[${trimmed
      .replace(/}\s*,\s*"okr":/g, '},{"okr":')
      .replace(/}\s*(?={\s*"okr")/g, '},{')}]`
  )
  if (injectedDelimiters !== null) return injectedDelimiters

  const segmentedObjects = segmentJsonObjects(trimmed)
  if (segmentedObjects.length > 0) {
    const parsedSegments = segmentedObjects
      .map(segment => attemptParse(segment))
      .filter((entry): entry is Record<string, unknown> => entry !== null)
    if (parsedSegments.length === segmentedObjects.length) {
      return parsedSegments
    }
  }

  const first = trimmed.indexOf('{')
  const last = trimmed.lastIndexOf('}')
  if (first === -1 || last === -1 || last <= first) {
    return null
  }

  const inner = trimmed.slice(first, last + 1)
  const innerDirect = attemptParse(inner)
  if (innerDirect !== null) return innerDirect

  return attemptParse(`[${inner}]`)
}

function normalizeStringArray(value: unknown, limit = 5): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map(entry => (typeof entry === 'string' ? entry.trim() : ''))
    .filter(entry => entry.length > 0)
    .slice(0, limit)
}

function segmentJsonObjects(text: string): string[] {
  const segments: string[] = []
  let depth = 0
  let start = -1

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '{') {
      if (depth === 0) start = i
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0 && start !== -1) {
        segments.push(text.slice(start, i + 1))
        start = -1
      }
    }
  }

  return segments
}

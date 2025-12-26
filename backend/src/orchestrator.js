import { z } from 'zod';
import { fetchSsot } from './services/qdrant.js';
import { generateDraftWithOpenAi, validateDraftWithOpenAi } from './services/openaiAdapter.js';
import { runDeterministicRules, validateManagerInputs } from './rules/deterministicRules.js';
import { runQuery } from './services/postgres.js';
import { logger } from './utils/logger.js';
import {
  saveAudit,
  saveValidation,
  saveEscalation,
  getValidation,
} from './store/memoryStore.js';

const contextSchema = z.object({
  managerKrs: z.array(z.string()).default([]),
  orgUnit: z.string().min(1),
  role: z.string().min(1),
  mode: z.enum(['build', 'validate']),
}).refine((data) => {
  // For build mode, orgUnit and role are required
  if (data.mode === 'build') {
    return data.orgUnit.length > 0 && data.role.length > 0;
  }
  // For validate mode, orgUnit and role can be empty (will use defaults)
  return true;
}, {
  message: "orgUnit and role are required for build mode",
  path: ["orgUnit"]
});

// Schema that allows empty strings for validation mode
const contextSchemaWithDefaults = z.object({
  managerKrs: z.array(z.string()).default([]),
  orgUnit: z.string().default(''),
  role: z.string().default(''),
  mode: z.enum(['build', 'validate']),
}).transform((data) => {
  // Provide defaults if empty for validation mode
  if (data.mode === 'validate') {
    return {
      ...data,
      orgUnit: data.orgUnit || 'General',
      role: data.role || 'Validator',
    };
  }
  return data;
});

const buildSchema = z.object({
  prompt: z.string().min(8),
  context: contextSchema,
  knowledgeBase: z
    .array(
      z.object({
        title: z.string(),
        source: z.string().optional(),
        excerpt: z.string(),
      })
    )
    .optional(),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().optional(),
      okrData: z.any().optional(),
    })
  ).optional(),
});

const validateSchema = z.object({
  prompt: z.string().min(8),
  context: contextSchemaWithDefaults,
  knowledgeBase: z
    .array(
      z.object({
        title: z.string(),
        source: z.string().optional(),
        excerpt: z.string(),
      })
    )
    .optional(),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().optional(),
      okrData: z.any().optional(),
    })
  ).optional(),
  existingDraftText: z.string().optional(),
});

const submitSchema = z.object({
  validationId: z.string(),
  submittedBy: z.string().optional(),
});

const escalateSchema = z.object({
  validationId: z.string(),
  reason: z.string().min(4),
  requestedBy: z.string().optional(),
});

async function persistAudit(flow, context, draft, ssot, rules, meta = {}) {
  const audit = saveAudit({
    flow,
    context,
    draft,
    ssot,
    status: rules.status,
    reasons: rules.reasons ?? [],
    escalationCode: rules.escalationCode,
    actions: rules.actions,
    meta,
  });

  // Try to persist to database, but don't fail if database is unavailable
  const dbResult = await runQuery(
    `INSERT INTO audit_logs(flow, status, context, payload)
     VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
    [flow, rules.status, JSON.stringify(context), JSON.stringify(audit)]
  );
  
  if (!dbResult) {
    logger.warn('[persistAudit] Database unavailable - audit saved in-memory only');
  }

  return audit;
}

function buildResponse({ draft, rules, audit, knowledgeRefs = [] }) {
  const validation = saveValidation({
    auditId: audit.id,
    status: rules.status,
    reasons: rules.reasons ?? [],
    escalationCode: rules.escalationCode,
    actions: rules.actions ?? [],
    draft: draft.okrs,
  });

  return {
    okrs: draft.okrs,
    validationStatus: rules.status,
    insights: draft.insights ?? '',
    executionPlan: draft.executionPlan ?? [],
    auditId: audit.id,
    validationId: validation.id,
    reasons: rules.reasons ?? [],
    knowledgeReferences: knowledgeRefs,
    escalation: rules.status === 'escalation'
      ? { code: rules.escalationCode, actions: rules.actions ?? [] }
      : null,
  };
}

function mergeValidation(detRules, aiRules) {
  const reasons = [...(detRules.reasons ?? []), ...(aiRules.reasons ?? [])];
  const actions = [...(detRules.actions ?? []), ...(aiRules.actions ?? [])];

  if (detRules.status === 'escalation' || aiRules.status === 'escalation') {
    return {
      status: 'escalation',
      escalationCode: detRules.escalationCode ?? aiRules.escalationCode ?? 'POLICY_REVIEW_REQUIRED',
      reasons,
      actions,
    };
  }

  if (detRules.status === 'fail' || aiRules.status === 'fail') {
    return { status: 'fail', reasons, actions };
  }

  return { status: 'pass', reasons, actions };
}

export async function handleBuild(payload) {
  const data = buildSchema.parse(payload);
  const managerCheck = validateManagerInputs(data.context);
  if (managerCheck.status !== 'ok') {
    const error = new Error(managerCheck.message);
    error.statusCode = 400;
    throw error;
  }

  const ssot = await fetchSsot(data.context);
  const draft = await generateDraftWithOpenAi({
    prompt: data.prompt,
    context: data.context,
    knowledgeBase: data.knowledgeBase ?? [],
    ssot,
  });

  const rules = runDeterministicRules({ draft, ssot });
  const audit = await persistAudit('BUILD', data.context, draft, ssot, rules, {
    knowledgeBase: data.knowledgeBase,
  });
  const knowledgeRefs = (data.knowledgeBase ?? []).map(doc => doc.title);
  return buildResponse({ draft, rules, audit, knowledgeRefs });
}

function parseDraftText(text) {
  if (!text) return { okrs: [] };
  const sections = text.split(/objective\s*\d*[:\-]/i).map(seg => seg.trim()).filter(Boolean);
  if (!sections.length) {
    return {
      okrs: [
        { objective: text.slice(0, 120), keyResults: [text.slice(0, 120)] },
      ],
    };
  }
  return {
    okrs: sections.map(section => {
      const [headline, ...rest] = section.split('\n');
      const keyResults = rest
        .map(line => line.replace(/^[-*]\s*/, '').trim())
        .filter(Boolean);
      return {
        objective: headline.trim(),
        keyResults: keyResults.length ? keyResults : [headline.trim()],
      };
    }),
  };
}

export async function handleValidate(payload) {
  const data = validateSchema.parse(payload);
  
  // Validation requires knowledge base documents
  if (!data.knowledgeBase || data.knowledgeBase.length === 0) {
    const error = new Error('Validation requires at least one knowledge base document. Please upload strategy or policy documents.');
    error.statusCode = 400;
    throw error;
  }
  
  // Fetch SSOT from Qdrant - this is required for validation
  let ssot;
  try {
    logger.info('[api:validate] Fetching SSOT from Qdrant...');
    ssot = await fetchSsot(data.context);
    logger.info('[api:validate] SSOT fetched successfully', { ssotCount: ssot?.length ?? 0 });
  } catch (error) {
    logger.error('[api:validate] Failed to fetch SSOT from Qdrant', {
      message: error.message,
      stack: error.stack,
      error: error
    });
    // Use the error message from fetchSsot if it's descriptive, otherwise use generic message
    const errorMessage = error.message && error.message.includes('Qdrant') 
      ? error.message 
      : 'Cannot connect to Qdrant vector database. Please ensure Qdrant is running and QDRANT_URL is configured correctly.';
    const qdrantError = new Error(errorMessage);
    qdrantError.statusCode = 503;
    throw qdrantError;
  }
  
  // fetchSsot will throw an error if it fails, so if we get here, ssot should be valid
  // Double-check that we have valid SSOT data
  if (!ssot || ssot.length === 0) {
    const error = new Error('Failed to retrieve SSOT documents from Qdrant. Please ensure Qdrant is running and contains knowledge documents.');
    error.statusCode = 503;
    throw error;
  }
  
  const draft = data.existingDraftText
    ? parseDraftText(data.existingDraftText)
    : parseDraftText(data.prompt);

  const detRules = runDeterministicRules({ draft, ssot });
  const aiRules = await validateDraftWithOpenAi({
    draft,
    context: data.context,
    ssot,
    knowledgeBase: data.knowledgeBase ?? [],
  });
  const rules = mergeValidation(detRules, aiRules);
  
  try {
    const audit = await persistAudit('VALIDATE', data.context, draft, ssot, rules, {
      aiRules,
      detRules,
    });
    const knowledgeRefs = (data.knowledgeBase ?? []).map(doc => doc.title);
    return buildResponse({ draft, rules, audit, knowledgeRefs });
  } catch (auditError) {
    // Log audit persistence error but don't fail the request - validation still succeeded
    logger.error('[api:validate] Failed to persist audit log', auditError);
    // Still return the validation result even if audit persistence failed
    const knowledgeRefs = (data.knowledgeBase ?? []).map(doc => doc.title);
    return buildResponse({ draft, rules, audit: { id: 'in-memory-only', flow: 'VALIDATE' }, knowledgeRefs });
  }
}

export async function handleSubmit(payload) {
  const data = submitSchema.parse(payload);
  const validation = getValidation(data.validationId);
  if (!validation) {
    return { status: 'error', message: 'Validation record not found.' };
  }
  if (validation.status !== 'pass') {
    return { status: 'blocked', reasons: validation.reasons ?? ['Latest validation is not PASS.'] };
  }

  await runQuery(
    `INSERT INTO submissions(validation_id, submitted_by, status)
     VALUES ($1, $2, 'accepted')`,
    [data.validationId, data.submittedBy ?? 'unknown']
  );

  return { status: 'accepted', validationId: data.validationId };
}

export async function handleEscalate(payload) {
  const data = escalateSchema.parse(payload);
  const validation = getValidation(data.validationId);
  if (!validation) {
    return { status: 'error', message: 'Validation record not found.' };
  }

  const record = saveEscalation({
    validationId: data.validationId,
    reason: data.reason,
    requestedBy: data.requestedBy ?? 'unknown',
  });

  await runQuery(
    `INSERT INTO escalations(validation_id, reason, requested_by)
     VALUES ($1, $2, $3)`,
    [data.validationId, data.reason, data.requestedBy ?? 'unknown']
  );

  return { status: 'escalated', caseId: record.id };
}


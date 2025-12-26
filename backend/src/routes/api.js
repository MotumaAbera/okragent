import { Router } from 'express';
import { z } from 'zod';
import {
  handleBuild,
  handleValidate,
  handleSubmit,
  handleEscalate,
} from '../orchestrator.js';
import { ingestKnowledgeDocs, deleteKnowledgeDoc, deleteAllKnowledgeDocs, testCollection } from '../services/qdrant.js';
import { logger } from '../utils/logger.js';

const router = Router();

const knowledgeSchema = z.object({
  documents: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(1),
        content: z.string().min(1),
        source: z.string().optional(),
        createdAt: z.string().optional(),
      })
    )
    .min(1),
});

router.post('/build', async (req, res) => {
  try {
    logger.info('[api:build] request');
    const result = await handleBuild(req.body);
    res.json(result);
  } catch (error) {
    logger.error('[api:build] error', error);
    res.status(error.statusCode ?? 400).json({ error: error.message });
  }
});

router.post('/validate', async (req, res) => {
  try {
    logger.info('[api:validate] request received', {
      hasKnowledgeBase: !!req.body.knowledgeBase?.length,
      knowledgeBaseCount: req.body.knowledgeBase?.length ?? 0,
      hasExistingDraftText: !!req.body.existingDraftText,
      hasPrompt: !!req.body.prompt,
    });
    const result = await handleValidate(req.body);
    logger.info('[api:validate] request completed successfully', {
      validationStatus: result.validationStatus,
      okrsCount: result.okrs?.length ?? 0,
    });
    res.json(result);
  } catch (error) {
    logger.error('[api:validate] error', {
      message: error.message,
      statusCode: error.statusCode,
      stack: error.stack,
      error: error
    });
    const statusCode = error.statusCode ?? 500;
    const message = error.message || 'Internal server error';
    res.status(statusCode).json({ error: message });
  }
});

router.post('/submit', async (req, res) => {
  try {
    const result = await handleSubmit(req.body);
    if (result.status === 'accepted') {
      res.json(result);
    } else if (result.status === 'blocked') {
      res.status(409).json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/escalate', async (req, res) => {
  try {
    logger.info('[api:escalate] request');
    const result = await handleEscalate(req.body);
    res.json(result);
  } catch (error) {
    logger.error('[api:escalate] error', error);
    res.status(400).json({ error: error.message });
  }
});

router.post('/knowledge', async (req, res) => {
  try {
    logger.info('[api:knowledge] POST request received', {
      documentCount: req.body.documents?.length ?? 0,
    });
    const data = knowledgeSchema.parse(req.body);
    const result = await ingestKnowledgeDocs(data.documents);
    logger.info('[api:knowledge] POST request completed successfully', {
      inserted: result.inserted,
    });
    res.json(result);
  } catch (error) {
    logger.error('[api:knowledge] POST error', {
      message: error.message,
      name: error.name,
      error: error
    });
    const status = error?.statusCode ?? (error?.name === 'ZodError' ? 400 : 500);
    res.status(status).json({ 
      error: error.message ?? 'Failed to ingest knowledge.',
      inserted: 0
    });
  }
});

router.delete('/knowledge/:id', async (req, res) => {
  try {
    const docId = req.params.id;
    logger.info('[api:knowledge] DELETE request received', { docId });
    const result = await deleteKnowledgeDoc(docId);
    logger.info('[api:knowledge] DELETE request completed successfully', { docId });
    res.json(result);
  } catch (error) {
    logger.error('[api:knowledge] DELETE error', {
      docId: req.params.id,
      message: error.message,
      error: error
    });
    const status = error?.statusCode ?? 500;
    res.status(status).json({ error: error.message ?? 'Failed to delete knowledge document.' });
  }
});

router.delete('/knowledge', async (req, res) => {
  try {
    logger.info('[api:knowledge] DELETE all request received');
    const result = await deleteAllKnowledgeDocs();
    logger.info('[api:knowledge] DELETE all request completed successfully');
    res.json(result);
  } catch (error) {
    logger.error('[api:knowledge] DELETE all error', {
      message: error.message,
      error: error
    });
    const status = error?.statusCode ?? 500;
    res.status(status).json({ error: error.message ?? 'Failed to delete knowledge documents.' });
  }
});

router.get('/knowledge/test', async (req, res) => {
  try {
    const collectionName = req.query.collection || 'okragent';
    logger.info('[api:knowledge] TEST connection request received', { collection: collectionName });
    const result = await testCollection(collectionName);
    logger.info('[api:knowledge] TEST connection completed successfully', { collection: collectionName });
    res.json(result);
  } catch (error) {
    logger.error('[api:knowledge] TEST connection error', {
      collection: req.query.collection,
      message: error.message,
      error: error
    });
    const status = error?.statusCode ?? 500;
    res.status(status).json({ error: error.message ?? 'Failed to test Qdrant connection.' });
  }
});

export default router;


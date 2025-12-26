import { QdrantClient } from '@qdrant/js-client-rest';
import { OpenAIEmbeddings } from '@langchain/openai';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

let client = null;

if (config.qdrant.url) {
  logger.info(`[qdrant] Initializing Qdrant client for ${config.qdrant.url}`, {
    hasApiKey: !!config.qdrant.apiKey,
    apiKeyLength: config.qdrant.apiKey?.length ?? 0
  });
  // For cloud deployments (AWS), use longer timeouts
  const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
  
  // Try to configure timeout - note: this may not work depending on client library version
  const clientConfig = {
    url: config.qdrant.url,
    apiKey: config.qdrant.apiKey || undefined,
  };
  
  // Add timeout if supported (some versions support this)
  if (isCloudDeployment) {
    // Try timeout in milliseconds (some versions support this)
    clientConfig.timeout = 60000; // 60 seconds
    logger.info('[qdrant] Cloud deployment detected - configured 60s timeout for requests');
  }
  
  client = new QdrantClient(clientConfig);
  
  if (isCloudDeployment) {
    logger.info('[qdrant] Cloud deployment detected - using extended timeouts for network operations');
  }
  if (!config.qdrant.apiKey) {
    logger.warn('[qdrant] No API key provided - this may cause authentication failures if Qdrant requires API key');
  }
} else {
  logger.warn('QDRANT_URL not provided; SSOT retrieval will use fallback snippets.');
}

function createEmbedder() {
  if (!config.openAiApiKey) {
    logger.warn('OPENAI_API_KEY missing; embeddings disabled.');
    return null;
  }
  return new OpenAIEmbeddings({
    openAIApiKey: config.openAiApiKey,
    model: 'text-embedding-3-small',
  });
}

async function embedQuery(text) {
  const embedder = createEmbedder();
  if (!embedder) return null;
  try {
    const vector = await embedder.embedQuery(text);
    return vector;
  } catch (error) {
    logger.error('Embedding failed', error);
    return null;
  }
}

async function ensureCollection(vectorSize) {
  if (!client) return false;
  
  // Use longer timeout for cloud deployments (AWS)
  const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
  const COLLECTION_CHECK_TIMEOUT = isCloudDeployment ? 30000 : 10000; // 30s for cloud, 10s for local
  
  // Check if collection exists with timeout
  try {
    logger.info(`[ensureCollection] Checking if collection ${config.qdrant.collection} exists at ${config.qdrant.url} (timeout: ${COLLECTION_CHECK_TIMEOUT}ms)`, {
      hasApiKey: !!config.qdrant.apiKey
    });
    const checkPromise = client.getCollection(config.qdrant.collection);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Qdrant connection timeout after ${COLLECTION_CHECK_TIMEOUT}ms`)), COLLECTION_CHECK_TIMEOUT);
    });
    const info = await Promise.race([checkPromise, timeoutPromise]);
    
    const existingSize = info?.result?.config?.params?.vectors?.size;
    if (existingSize && existingSize !== vectorSize) {
      logger.warn(
        `Qdrant collection vector size mismatch (expected ${vectorSize}, got ${existingSize}).`
      );
    }
    logger.info(`[ensureCollection] Collection ${config.qdrant.collection} exists`);
    return true;
  } catch (error) {
    const notFound = error?.response?.status === 404;
    const isTimeout = error.message?.includes('timeout') || error.code === 'UND_ERR_CONNECT_TIMEOUT';
    
    if (isTimeout) {
      logger.error(`[ensureCollection] Connection to Qdrant at ${config.qdrant.url} timed out`, {
        url: config.qdrant.url,
        error: error.message || error.code
      });
      throw new Error(
        `Cannot connect to Qdrant server at ${config.qdrant.url}. ` +
        `Please ensure Qdrant is running and accessible. ` +
        `Connection timeout after ${COLLECTION_CHECK_TIMEOUT}ms.`
      );
    }
    
    if (!notFound) {
      const errorCode = error.code || error.cause?.code;
      const errorMessage = error.message || error.cause?.message || 'Connection failed';
      const isNetworkError = errorCode === 'UND_ERR_CONNECT_TIMEOUT' || 
                            errorCode === 'ENOTFOUND' || 
                            errorCode === 'ECONNREFUSED' ||
                            errorMessage.includes('fetch failed') ||
                            errorMessage.includes('ECONNREFUSED');
      
      logger.error('[ensureCollection] Failed to inspect Qdrant collection', {
        url: config.qdrant.url,
        message: errorMessage,
        code: errorCode,
        cause: error.cause,
        error: error
      });
      
      if (isNetworkError) {
        throw new Error(
          `Cannot connect to Qdrant server at ${config.qdrant.url}. ` +
          `Please verify: (1) Qdrant is running and accessible, (2) The URL is correct, ` +
          `(3) Network/firewall allows connections, (4) SSL certificate is valid (for HTTPS). ` +
          `Original error: ${errorMessage}`
        );
      }
      
      throw new Error(
        `Failed to connect to Qdrant at ${config.qdrant.url}: ${errorMessage}`
      );
    }
  }

  // Collection doesn't exist, try to create it
  try {
    logger.info(`[ensureCollection] Creating collection ${config.qdrant.collection}`);
    const createPromise = client.createCollection(config.qdrant.collection, {
      vectors: { size: vectorSize, distance: 'Cosine' },
    });
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Qdrant connection timeout after ${COLLECTION_CHECK_TIMEOUT}ms`)), COLLECTION_CHECK_TIMEOUT);
    });
    await Promise.race([createPromise, timeoutPromise]);
    logger.info(`[ensureCollection] Created Qdrant collection ${config.qdrant.collection}`);
    return true;
  } catch (error) {
    const errorCode = error.code || error.cause?.code;
    const errorMessage = error.message || error.cause?.message || 'Creation failed';
    const isTimeout = errorMessage.includes('timeout') || errorCode === 'UND_ERR_CONNECT_TIMEOUT';
    
    logger.error('[ensureCollection] Failed to create Qdrant collection', {
      url: config.qdrant.url,
      message: errorMessage,
      code: errorCode,
      cause: error.cause,
      error: error
    });
    
    if (isTimeout) {
      throw new Error(
        `Cannot connect to Qdrant server at ${config.qdrant.url} to create collection. ` +
        `Please ensure Qdrant is running and accessible. ` +
        `Connection timeout after ${COLLECTION_CHECK_TIMEOUT}ms.`
      );
    }
    
    const isNetworkError = errorCode === 'UND_ERR_CONNECT_TIMEOUT' || 
                          errorCode === 'ENOTFOUND' || 
                          errorCode === 'ECONNREFUSED' ||
                          errorMessage.includes('fetch failed') ||
                          errorMessage.includes('ECONNREFUSED');
    
    if (isNetworkError) {
      throw new Error(
        `Cannot connect to Qdrant server at ${config.qdrant.url} to create collection. ` +
        `Please verify: (1) Qdrant is running and accessible, (2) The URL is correct, ` +
        `(3) Network/firewall allows connections, (4) SSL certificate is valid (for HTTPS). ` +
        `Original error: ${errorMessage}`
      );
    }
    
    throw new Error(
      `Failed to create Qdrant collection at ${config.qdrant.url}: ${errorMessage}`
    );
  }
}

export async function fetchSsot(context, limit = 5) {
  if (!client) {
    logger.error('Qdrant client not initialized - QDRANT_URL not configured');
    throw new Error('Qdrant client is not configured. Please set QDRANT_URL environment variable.');
  }

  const queryText = [
    `role: ${context.role ?? ''}`,
    `orgUnit: ${context.orgUnit ?? ''}`,
    `mode: ${context.mode ?? ''}`,
    `managerKrs: ${(context.managerKrs ?? []).join('; ')}`,
  ].join(' | ');

  const vector = await embedQuery(queryText);
  if (!vector) {
    logger.error('Embedding unavailable - OPENAI_API_KEY may be missing or invalid');
    throw new Error('Cannot generate embeddings for SSOT search. Please ensure OPENAI_API_KEY is configured.');
  }

  // Use longer timeout for cloud deployments (AWS)
  const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
  const QDRANT_SEARCH_TIMEOUT = isCloudDeployment ? 30000 : 10000; // 30s for cloud, 10s for local
  const searchPromise = client.search(config.qdrant.collection, {
    vector,
    limit,
    with_payload: true,
  });
  
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Qdrant search timeout after ${QDRANT_SEARCH_TIMEOUT}ms`));
    }, QDRANT_SEARCH_TIMEOUT);
  });

  try {
    const response = await Promise.race([searchPromise, timeoutPromise]);

    const results = response.map(hit => ({
      title: hit.payload?.title ?? 'SSOT Document',
      content: hit.payload?.content ?? '',
      score: hit.score ?? 0,
    }));
    
    if (results.length === 0) {
      logger.warn('Qdrant search returned no results - collection may be empty');
      throw new Error('No SSOT documents found in Qdrant. Please ensure knowledge documents have been ingested.');
    }
    
    return results;
  } catch (error) {
    logger.error('Qdrant search failed', {
      message: error.message,
      error: error
    });
    // If it's already an Error we threw (no results, embedding failed, timeout, etc), re-throw it
    if (error instanceof Error && (error.message.includes('embeddings') || error.message.includes('SSOT documents') || error.message.includes('timeout'))) {
      throw error;
    }
    // For connection/timeout errors, wrap them with a clearer message
    throw new Error(`Cannot connect to Qdrant vector database: ${error.message || 'Connection timeout or unavailable'}`);
  }
}

export async function ingestKnowledgeDocs(documents = []) {
  if (!client) {
    logger.error('Qdrant client unavailable; skipping knowledge ingestion.');
    throw new Error('Qdrant client is not configured. Please set QDRANT_URL environment variable.');
  }

  const validDocs = documents
    .filter(doc => doc?.content && doc?.title)
    .map(doc => ({
      ...doc,
      id: doc.id ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      createdAt: doc.createdAt ?? new Date().toISOString(),
      source: doc.source ?? 'user',
    }));

  if (!validDocs.length) {
    throw new Error('No valid documents provided. Documents must have both title and content.');
  }

  logger.info(`[ingestKnowledgeDocs] Processing ${validDocs.length} documents`);

  const embedder = createEmbedder();
  if (!embedder) {
    logger.error('Embedding unavailable; cannot ingest knowledge docs.');
    throw new Error('OpenAI API key is missing or invalid. Cannot generate embeddings.');
  }

  // Generate embeddings with timeout
  let vectors;
  try {
    logger.info('[ingestKnowledgeDocs] Generating embeddings...');
    const texts = validDocs.map(doc => `${doc.title}\n${doc.content}`);
    // Embedding timeout - OpenAI API calls can take time, especially for large documents
    const EMBEDDING_TIMEOUT = 120000; // 120 seconds (2 minutes) for cloud deployments
    const embeddingPromise = embedder.embedDocuments(texts);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Embedding timeout after ${EMBEDDING_TIMEOUT}ms`)), EMBEDDING_TIMEOUT);
    });
    vectors = await Promise.race([embeddingPromise, timeoutPromise]);
    logger.info(`[ingestKnowledgeDocs] Successfully generated ${vectors.length} embeddings`);
  } catch (error) {
    logger.error('[ingestKnowledgeDocs] Failed to embed documents', {
      message: error.message,
      error: error
    });
    throw new Error(`Unable to embed knowledge documents: ${error.message || 'Embedding failed'}`);
  }

  const vectorSize = vectors?.[0]?.length;
  if (!vectorSize || !vectors || vectors.length !== validDocs.length) {
    logger.error('[ingestKnowledgeDocs] Invalid embedding results', {
      vectorSize,
      vectorsLength: vectors?.length,
      docsLength: validDocs.length
    });
    throw new Error('Invalid embedding results. Expected embeddings for all documents.');
  }

  // Ensure collection exists
  try {
    await ensureCollection(vectorSize);
  } catch (error) {
    logger.error('[ingestKnowledgeDocs] Failed to ensure collection', error);
    throw new Error(`Failed to create or verify Qdrant collection: ${error.message}`);
  }

  // Prepare points for Qdrant
  const points = validDocs.map((doc, idx) => ({
    id: doc.id,
    vector: vectors[idx],
    payload: {
      title: doc.title,
      content: doc.content,
      source: doc.source,
      createdAt: doc.createdAt,
      type: 'knowledge',
    },
  }));

  // Upsert to Qdrant with timeout for cloud deployments
  try {
    const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
    const UPSERT_TIMEOUT = isCloudDeployment ? 60000 : 30000; // 60s for cloud, 30s for local
    
    logger.info(`[ingestKnowledgeDocs] Upserting ${points.length} points to Qdrant collection ${config.qdrant.collection}`);
    const upsertPromise = client.upsert(config.qdrant.collection, { points, wait: true });
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Upsert timeout after ${UPSERT_TIMEOUT}ms`)), UPSERT_TIMEOUT);
    });
    await Promise.race([upsertPromise, timeoutPromise]);
    logger.info(`[ingestKnowledgeDocs] Successfully inserted ${points.length} documents into Qdrant`);
    
    return {
      inserted: points.length,
      documents: points.map(p => ({ id: p.id, title: p.payload.title })),
    };
  } catch (error) {
    const errorCode = error.code || error.cause?.code;
    const errorMessage = error.message || error.cause?.message || 'Upsert operation failed';
    const isNetworkError = errorCode === 'UND_ERR_CONNECT_TIMEOUT' || 
                          errorCode === 'ENOTFOUND' || 
                          errorCode === 'ECONNREFUSED' ||
                          errorMessage.includes('fetch failed') ||
                          errorMessage.includes('ECONNREFUSED');
    
    logger.error('[ingestKnowledgeDocs] Qdrant upsert failed', {
      url: config.qdrant.url,
      message: errorMessage,
      code: errorCode,
      cause: error.cause,
      error: error
    });
    
    if (isNetworkError) {
      throw new Error(
        `Cannot connect to Qdrant server at ${config.qdrant.url} to write documents. ` +
        `Please verify: (1) Qdrant is running and accessible, (2) The URL is correct, ` +
        `(3) Network/firewall allows connections, (4) SSL certificate is valid (for HTTPS). ` +
        `Original error: ${errorMessage}`
      );
    }
    
    throw new Error(`Failed to write documents to Qdrant: ${errorMessage}`);
  }
}

export async function deleteKnowledgeDoc(docId) {
  if (!client) {
    logger.error('Qdrant client unavailable; cannot delete document.');
    throw new Error('Qdrant client is not configured. Please set QDRANT_URL environment variable.');
  }

  if (!docId) {
    throw new Error('Document ID is required for deletion.');
  }

  try {
    const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
    const DELETE_TIMEOUT = isCloudDeployment ? 30000 : 10000; // 30s for cloud, 10s for local
    
    logger.info(`[deleteKnowledgeDoc] Deleting document ${docId} from Qdrant collection ${config.qdrant.collection}`);
    const deletePromise = client.delete(config.qdrant.collection, {
      wait: true,
      points: [docId],
    });
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Delete timeout after ${DELETE_TIMEOUT}ms`)), DELETE_TIMEOUT);
    });
    await Promise.race([deletePromise, timeoutPromise]);
    logger.info(`[deleteKnowledgeDoc] Successfully deleted document ${docId}`);
    return { deleted: true, id: docId };
  } catch (error) {
    logger.error('[deleteKnowledgeDoc] Failed to delete document', {
      docId,
      message: error.message,
      error: error
    });
    // If document doesn't exist, that's okay - it's already deleted
    if (error?.response?.status === 404 || error.message?.includes('not found')) {
      logger.warn(`[deleteKnowledgeDoc] Document ${docId} not found in Qdrant (may already be deleted)`);
      return { deleted: true, id: docId, note: 'Document was not found in Qdrant' };
    }
    throw new Error(`Failed to delete document from Qdrant: ${error.message || 'Delete operation failed'}`);
  }
}

export async function deleteAllKnowledgeDocs() {
  if (!client) {
    logger.error('Qdrant client unavailable; cannot delete documents.');
    throw new Error('Qdrant client is not configured. Please set QDRANT_URL environment variable.');
  }

  try {
    const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
    const DELETE_TIMEOUT = isCloudDeployment ? 60000 : 30000; // 60s for cloud, 30s for local
    
    logger.info(`[deleteAllKnowledgeDocs] Deleting all documents from Qdrant collection ${config.qdrant.collection}`);
    // Delete all points by filtering with payload.type === 'knowledge'
    const deletePromise = client.delete(config.qdrant.collection, {
      wait: true,
      filter: {
        must: [
          {
            key: 'type',
            match: { value: 'knowledge' }
          }
        ]
      }
    });
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Delete all timeout after ${DELETE_TIMEOUT}ms`)), DELETE_TIMEOUT);
    });
    await Promise.race([deletePromise, timeoutPromise]);
    logger.info('[deleteAllKnowledgeDocs] Successfully deleted all knowledge documents');
    return { deleted: true, count: 'all' };
  } catch (error) {
    logger.error('[deleteAllKnowledgeDocs] Failed to delete documents', {
      message: error.message,
      error: error
    });
    throw new Error(`Failed to delete documents from Qdrant: ${error.message || 'Delete operation failed'}`);
  }
}

export async function testCollection(collectionName = 'okragent') {
  if (!client) {
    logger.error('Qdrant client unavailable; cannot test collection.');
    throw new Error('Qdrant client is not configured. Please set QDRANT_URL environment variable.');
  }

  const isCloudDeployment = !config.qdrant.url.includes('localhost') && !config.qdrant.url.includes('127.0.0.1');
  const TEST_TIMEOUT = isCloudDeployment ? 30000 : 10000; // 30s for cloud, 10s for local

  try {
    logger.info(`[testCollection] Testing connection to collection ${collectionName} at ${config.qdrant.url}`, {
      hasApiKey: !!config.qdrant.apiKey
    });
    
    // Try to get collection info
    const infoPromise = client.getCollection(collectionName);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Test connection timeout after ${TEST_TIMEOUT}ms`)), TEST_TIMEOUT);
    });
    const collectionInfo = await Promise.race([infoPromise, timeoutPromise]);
    
    const pointsCount = collectionInfo?.result?.points_count ?? 0;
    const vectorsCount = collectionInfo?.result?.vectors_count ?? 0;
    
    logger.info(`[testCollection] Successfully connected to collection ${collectionName}`, {
      pointsCount,
      vectorsCount,
      status: collectionInfo?.result?.status
    });

    // Try to read a few points if available
    let samplePoints = [];
    if (pointsCount > 0) {
      try {
        const scrollPromise = client.scroll(collectionName, {
          limit: Math.min(5, pointsCount),
          with_payload: true,
          with_vectors: false
        });
        const scrollTimeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error(`Scroll timeout after ${TEST_TIMEOUT}ms`)), TEST_TIMEOUT);
        });
        const scrollResult = await Promise.race([scrollPromise, scrollTimeoutPromise]);
        samplePoints = scrollResult?.result?.points?.map(point => ({
          id: point.id,
          payload: point.payload
        })) ?? [];
      } catch (scrollError) {
        logger.warn('[testCollection] Could not retrieve sample points', {
          message: scrollError.message
        });
      }
    }

    return {
      success: true,
      collection: collectionName,
      url: config.qdrant.url,
      pointsCount,
      vectorsCount,
      status: collectionInfo?.result?.status,
      config: collectionInfo?.result?.config,
      samplePoints: samplePoints.slice(0, 3) // Return first 3 points as samples
    };
  } catch (error) {
    const errorCode = error.code || error.cause?.code;
    const errorMessage = error.message || error.cause?.message || 'Connection test failed';
    
    logger.error('[testCollection] Failed to test collection connection', {
      collection: collectionName,
      url: config.qdrant.url,
      message: errorMessage,
      code: errorCode,
      cause: error.cause,
      error: error
    });

    const isTimeout = errorMessage.includes('timeout') || errorCode === 'UND_ERR_CONNECT_TIMEOUT';
    const isNetworkError = errorCode === 'UND_ERR_CONNECT_TIMEOUT' || 
                          errorCode === 'ENOTFOUND' || 
                          errorCode === 'ECONNREFUSED' ||
                          errorMessage.includes('fetch failed') ||
                          errorMessage.includes('ECONNREFUSED');

    if (isTimeout || isNetworkError) {
      throw new Error(
        `Cannot connect to Qdrant server at ${config.qdrant.url} to test collection ${collectionName}. ` +
        `Please verify: (1) Qdrant is running and accessible, (2) The URL is correct, ` +
        `(3) Network/firewall allows connections, (4) SSL certificate is valid (for HTTPS), (5) API key is correct. ` +
        `Original error: ${errorMessage}`
      );
    }

    throw new Error(`Failed to test Qdrant collection: ${errorMessage}`);
  }
}


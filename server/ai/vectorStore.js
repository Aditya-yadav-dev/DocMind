import { QdrantClient } from '@qdrant/js-client-rest';
import { QdrantVectorStore } from '@langchain/qdrant';
import { getEmbeddings } from './embeddings.js';

let client;
let readyPromise;

const collectionName = () => process.env.QDRANT_COLLECTION || 'docmind_chunks';

export const getQdrantClient = () => {
  if (!client) {
    client = new QdrantClient({
      url: process.env.QDRANT_URL,
      apiKey: process.env.QDRANT_API_KEY,
       checkCompatibility: false,
    });
  }
  return client;
};

const ensureCollection = async () => {
  const qdrant = getQdrantClient();
  const name = collectionName();

  const { exists } = await qdrant.collectionExists(name);
  if (!exists) {
    // Ask the embedding model for its vector size instead of hardcoding it
    const probe = await getEmbeddings().embedQuery('dimension probe');
    await qdrant.createCollection(name, {
      vectors: { size: probe.length, distance: 'Cosine' },
    });
    console.log(`Created Qdrant collection "${name}" (${probe.length} dimensions)`);
  }

  // Indexes make filtering by workspace/document fast
  for (const field of ['metadata.workspaceId', 'metadata.documentId']) {
    try {
      await qdrant.createPayloadIndex(name, {
        field_name: field,
        field_schema: 'keyword',
        wait: true,
      });
    } catch (err) {
      console.warn(`Payload index warning for ${field}: ${err.message}`);
    }
  }
};

// Runs once; if it fails, the next call retries
export const initVectorStore = () => {
  if (!readyPromise) {
    readyPromise = ensureCollection().catch((err) => {
      readyPromise = undefined;
      throw err;
    });
  }
  return readyPromise;
};

export const getVectorStore = async () => {
  await initVectorStore();
  return new QdrantVectorStore(getEmbeddings(), {
    client: getQdrantClient(),
    collectionName: collectionName(),
  });
};

const workspaceFilter = (workspaceId) => ({
  must: [{ key: 'metadata.workspaceId', match: { value: String(workspaceId) } }],
});

// Semantic search, always scoped to one workspace
export const searchChunks = async (query, workspaceId, k = 4) => {
  const store = await getVectorStore();
  const results = await store.similaritySearchWithScore(query, k, workspaceFilter(workspaceId));
  return results.map(([doc, score]) => ({
    text: doc.pageContent,
    score,
    filename: doc.metadata.filename,
    page: doc.metadata.page,
  }));
};

// field is 'workspaceId' or 'documentId'
export const deleteVectors = async (field, value) => {
  await initVectorStore();
  await getQdrantClient().delete(collectionName(), {
    wait: true,
    filter: { must: [{ key: `metadata.${field}`, match: { value: String(value) } }] },
  });
};
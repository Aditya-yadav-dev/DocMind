import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';

let embeddings;

export const getEmbeddings = () => {
  if (!embeddings) {
    embeddings = new GoogleGenerativeAIEmbeddings({
      model: process.env.EMBEDDING_MODEL || 'gemini-embedding-001',
      apiKey: process.env.GOOGLE_API_KEY,
    });
  }
  return embeddings;
};
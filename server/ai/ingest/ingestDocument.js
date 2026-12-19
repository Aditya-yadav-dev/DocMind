import fs from 'fs/promises';
import path from 'path';
import { Document as LCDocument } from '@langchain/core/documents';
import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { getVectorStore } from '../vectorStore.js';

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;
const MAX_CHUNKS = 1500; // protects your free embedding quota
const BATCH_SIZE = 50;

const loadFile = async (filePath, ext) => {
  if (ext === '.pdf') return new PDFLoader(filePath).load(); // one Document per page
  const text = await fs.readFile(filePath, 'utf-8');
  return [new LCDocument({ pageContent: text, metadata: {} })];
};

export const ingestFile = async ({ filePath, originalName, workspaceId, documentId }) => {
  const ext = path.extname(originalName).toLowerCase();

  const rawDocs = await loadFile(filePath, ext);
  const pageCount = ext === '.pdf' ? rawDocs.length : 1;

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
  });
  const split = await splitter.splitDocuments(rawDocs);

  // Keep only what we need in the metadata, and drop near-empty chunks
  const chunks = split
    .filter((c) => c.pageContent.trim().length > 20)
    .map(
      (c, i) =>
        new LCDocument({
          pageContent: c.pageContent,
          metadata: {
            workspaceId: String(workspaceId),
            documentId: String(documentId),
            filename: originalName,
            page: c.metadata?.loc?.pageNumber ?? null,
            chunkIndex: i,
          },
        })
        
    );

  if (chunks.length === 0) {
    throw new Error('No readable text found. Scanned PDFs need OCR, which is not supported.');
  }
  if (chunks.length > MAX_CHUNKS) {
    throw new Error(`Document is too large (${chunks.length} chunks, max ${MAX_CHUNKS}).`);
  }

  const store = await getVectorStore();
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    await store.addDocuments(chunks.slice(i, i + BATCH_SIZE));
  }

  return { chunkCount: chunks.length, pageCount };
};
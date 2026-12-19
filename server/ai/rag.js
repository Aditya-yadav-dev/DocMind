import { SystemMessage, HumanMessage, AIMessage } from '@langchain/core/messages';
import { getChatModel } from './chatModel.js';
import { searchChunks } from './vectorStore.js';
import { SYSTEM_PROMPT, buildUserTurn } from './prompts/ragPrompt.js';

const TOP_K = 5;
const HISTORY_LIMIT = 6; // last 3 exchanges

export const retrieve = async (question, workspaceId) => {
  const chunks = await searchChunks(question, workspaceId, TOP_K);
  return chunks.map((c, i) => ({ index: i + 1, ...c }));
};

// Old answers contain [1], [2]... that refer to a previous turn's numbering.
// Strip them so they don't confuse the model about the current context.
const stripCitations = (text) => text.replace(/\s*\[\d+\]/g, '');

const withSummary = (summary) =>
  summary
    ? `${SYSTEM_PROMPT}\n\nConversation summary, for continuity only. It may help you understand what "it" or "that" refers to, but it is NOT a source of facts about the documents. Answer only from <context>:\n${summary}`
    : SYSTEM_PROMPT;

export const buildAnswerMessages = (question, chunks, history, summary = '') => [
  new SystemMessage(withSummary(summary)),
  ...history.slice(-HISTORY_LIMIT).map((m) =>
    m.role === 'user'
      ? new HumanMessage(m.content.slice(0, 2000))
      : new AIMessage(stripCitations(m.content).slice(0, 2000))
  ),
  new HumanMessage(buildUserTurn(question, chunks)),
];

// Async generator that yields answer text as it arrives
export async function* streamAnswer({ question, chunks, history, signal }) {
  const stream = await getChatModel().stream(buildAnswerMessages(question, chunks, history), { signal });

  for await (const chunk of stream) {
    const text =
      typeof chunk.content === 'string'
        ? chunk.content
        : (chunk.content || []).map((part) => part.text ?? '').join('');
    if (text) yield text;
  }
}
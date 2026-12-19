import { ChatGroq } from '@langchain/groq';

let model;

export const getChatModel = () => {
  if (!model) {
    model = new ChatGroq({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      apiKey: process.env.GROQ_API_KEY,
      temperature: 0.2,
      maxTokens: 2048, // gpt-oss is a reasoning model, so this budget includes its thinking tokens
    });
  }
  return model;
};
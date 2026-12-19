import 'dotenv/config';
import { getChatModel } from './chatModel.js';

const res = await getChatModel().invoke('Reply with the single word: ready');
console.log('Model replied:', res.content);

console.log('Smoke test completed successfully.',process.env.GROQ_API_KEY);
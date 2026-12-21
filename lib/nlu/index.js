import { config, hasAI } from '../config.js';
import { parseRules } from './ruleParser.js';
import { parseLLM } from './llmParser.js';

/**
 * Picks the parser: the LLM when a key is configured (with the rule parser as a fallback
 * if the AI call fails), otherwise the offline rule parser.
 */
export async function parse(text, ctx) {
  const mode = config.nluMode;
  if (mode === 'rules' || (mode === 'auto' && !hasAI())) return parseRules(text, ctx);
  try {
    return await parseLLM(text, ctx);
  } catch (err) {
    console.warn('[nlu] LLM parser failed, using rules:', err.message);
    return parseRules(text, ctx);
  }
}

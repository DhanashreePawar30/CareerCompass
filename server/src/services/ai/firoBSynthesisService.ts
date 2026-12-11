import {
  FiroBSynthesisRequest,
  FiroBSynthesisRequestSchema,
  FiroBSynthesisResult,
  FiroBSynthesisResultSchema,
} from './firoBSchema.js';
import {
  GeminiClientLike,
  generateGeminiJson,
} from './geminiClient.js';
import { FIRO_B_SYSTEM_PROMPT, buildFiroBUserPrompt } from './firoBPrompt.js';
import { generateFiroBFallback } from './firoBFallback.js';

/** Where the synthesis came from, so clients can tell real AI output from the deterministic fallback. */
export type FiroBSynthesisResponse = FiroBSynthesisResult & {
  source: 'gemini' | 'fallback';
  fallbackReason?: string;
  usage?: { model: string; inputTokens: number; outputTokens: number };
};

export interface SynthesizeFiroBOptions {
  client?: GeminiClientLike | null;
  modelOverride?: string;
  timeoutMs?: number;
}

function fallback(input: FiroBSynthesisRequest, reason: string): FiroBSynthesisResponse {
  return { ...generateFiroBFallback(input), source: 'fallback', fallbackReason: reason };
}

export async function synthesizeFiroB(
  rawInput: unknown,
  options: SynthesizeFiroBOptions = {}
): Promise<FiroBSynthesisResponse> {
  // 1. Validate Input
  const parsedInputResult = FiroBSynthesisRequestSchema.safeParse(rawInput);
  if (!parsedInputResult.success) {
    console.error('[FIRO-B AI Service] Input validation failed:', parsedInputResult.error.format());
    throw new Error('Invalid FIRO-B synthesis input.');
  }

  const input: FiroBSynthesisRequest = parsedInputResult.data;

  // 2. Call Google Gemini via shared provider client
  const result = await generateGeminiJson({
    systemInstruction: FIRO_B_SYSTEM_PROMPT,
    userPrompt: buildFiroBUserPrompt(input),
    schema: FiroBSynthesisResultSchema,
    temperature: 0.4,
    client: options.client,
    modelOverride: options.modelOverride,
    timeoutMs: options.timeoutMs,
  });

  if (!result.ok || !result.data) {
    return fallback(input, result.reason ?? 'gemini_error');
  }

  return {
    ...FiroBSynthesisResultSchema.parse(result.data),
    source: 'gemini',
    usage: result.usage,
  };
}

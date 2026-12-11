import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import '../../config/env.js';

const PLACEHOLDER_KEYS = new Set(['your_gemini_api_key', 'your_gemini_api_key_here']);
const PLACEHOLDER_MODELS = new Set(['your_selected_model']);

export type GeminiErrorReason =
  | 'gemini_not_configured'
  | 'invalid_api_key'
  | 'rate_limited'
  | 'timeout'
  | 'empty_response'
  | 'invalid_json'
  | 'invalid_ai_output'
  | 'gemini_error';

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: string;
      config?: {
        systemInstruction?: string;
        responseMimeType?: string;
        temperature?: number;
      };
    }): Promise<{
      text?: string;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    }>;
  };
}

export function getGeminiApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!key || PLACEHOLDER_KEYS.has(key)) {
    return '';
  }
  return key;
}

export function getGeminiModel(): string {
  const model = process.env.GEMINI_MODEL?.trim() ?? '';
  if (!model || PLACEHOLDER_MODELS.has(model)) {
    return '';
  }
  return model;
}

export function getGeminiTimeoutMs(): number {
  const raw = Number(process.env.GEMINI_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 20000;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey() && getGeminiModel());
}

/**
 * Validates Gemini configuration at startup when AI_ENABLED=true.
 * Never logs API keys or secrets.
 */
export function validateGeminiConfigAtStartup(): void {
  const aiEnabled = process.env.AI_ENABLED === 'true';
  if (!aiEnabled) {
    return;
  }
  if (!getGeminiApiKey()) {
    throw new Error(
      '[Gemini] FATAL: GEMINI_API_KEY must be set to a valid API key when AI_ENABLED=true.'
    );
  }
  if (!getGeminiModel()) {
    throw new Error(
      '[Gemini] FATAL: GEMINI_MODEL must be set when AI_ENABLED=true.'
    );
  }
}

export function getGeminiClient(): GeminiClientLike | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey }) as unknown as GeminiClientLike;
}

export function classifyGeminiError(error: unknown): GeminiErrorReason {
  const err = error as { status?: number; code?: string | number; message?: string } | null;
  const status = err?.status ?? (typeof err?.code === 'number' ? err.code : undefined);
  const message = (err?.message ?? '').toLowerCase();

  if (message.includes('timeout') || message.includes('timed out') || err?.code === 'ETIMEDOUT') {
    return 'timeout';
  }
  if (status === 429 || message.includes('rate limit') || message.includes('resource_exhausted') || message.includes('quota')) {
    return 'rate_limited';
  }
  if (status === 401 || status === 403 || message.includes('api key not valid') || message.includes('invalid api key') || message.includes('api_key_invalid')) {
    return 'invalid_api_key';
  }
  return 'gemini_error';
}

export interface GenerateGeminiJsonResult<T> {
  ok: boolean;
  data?: T;
  reason?: GeminiErrorReason;
  model: string;
  usage?: {
    model: string;
    inputTokens: number;
    outputTokens: number;
  };
}

/**
 * Shared Gemini structured JSON generation helper with timeout, error classification,
 * and Zod schema validation.
 */
export async function generateGeminiJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
  timeoutMs?: number;
  client?: GeminiClientLike | null;
  modelOverride?: string;
}): Promise<GenerateGeminiJsonResult<T>> {
  const model = params.modelOverride?.trim() || getGeminiModel();
  const client = params.client !== undefined ? params.client : getGeminiClient();

  if (!client || !model) {
    return {
      ok: false,
      reason: 'gemini_not_configured',
      model,
    };
  }

  const timeoutMs = params.timeoutMs ?? getGeminiTimeoutMs();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const requestPromise = client.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        temperature: params.temperature ?? 0.4,
      },
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error(`Gemini request timed out after ${timeoutMs}ms`);
        (timeoutErr as Error & { code?: string }).code = 'ETIMEDOUT';
        reject(timeoutErr);
      }, timeoutMs);
    });

    const response = await Promise.race([requestPromise, timeoutPromise]);
    const rawText = response?.text?.trim();
    if (!rawText) {
      return { ok: false, reason: 'empty_response', model };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return { ok: false, reason: 'invalid_json', model };
    }

    const validated = params.schema.safeParse(parsedJson);
    if (!validated.success) {
      return { ok: false, reason: 'invalid_ai_output', model };
    }

    const inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
    const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;

    return {
      ok: true,
      data: validated.data,
      model,
      usage: {
        model,
        inputTokens,
        outputTokens,
      },
    };
  } catch (error) {
    const reason = classifyGeminiError(error);
    console.error(`[Gemini Client] Request failed (${reason})`);
    return { ok: false, reason, model };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

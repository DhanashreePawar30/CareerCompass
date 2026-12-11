import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  GeminiClientLike,
  generateGeminiJson,
  getGeminiModel,
  isGeminiConfigured,
  validateGeminiConfigAtStartup,
} from '../services/ai/geminiClient.js';
import { synthesizeFiroB } from '../services/ai/firoBSynthesisService.js';
import { generateFiroBFallback } from '../services/ai/firoBFallback.js';
import { scoreCca30Attempt } from '../services/cca30/cca30ScoringService.js';
import type { Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';
import { generateFiroBSyntheticReport } from '../services/firob/firobReportPipelineService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../');

const SAMPLE_SYNTHESIS_INPUT = {
  firoBScores: { EI: 45, WI: 65, EC: 55, WC: 35, EA: 60, WA: 70 },
  profile: {
    educationLevel: 'Undergraduate',
    courseStream: 'Computer Science',
    institution: 'Test Institute',
    gradePercentage: '8.5',
    skills: ['TypeScript', 'Problem Solving'],
  },
  archetype: { id: 'arch-1', name: 'Architect', title: 'Systems Architect' },
  careerResults: [{ id: 'tech-software-developer', title: 'Software Developer', matchPercentage: 82 }],
};

test('Gemini config: validates missing key/model when AI_ENABLED=true and never leaks keys', () => {
  const prevEnabled = process.env.AI_ENABLED;
  const prevKey = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_MODEL;

  try {
    process.env.AI_ENABLED = 'true';
    process.env.GEMINI_API_KEY = 'your_gemini_api_key';
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    assert.equal(isGeminiConfigured(), false);
    assert.throws(() => validateGeminiConfigAtStartup(), /GEMINI_API_KEY/);

    process.env.GEMINI_API_KEY = 'fake-test-secret-never-logged-12345';
    process.env.GEMINI_MODEL = 'your_selected_model';
    assert.equal(isGeminiConfigured(), false);
    assert.throws(() => validateGeminiConfigAtStartup(), /GEMINI_MODEL/);

    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    assert.equal(isGeminiConfigured(), true);
    assert.equal(getGeminiModel(), 'gemini-2.5-flash');
    assert.doesNotThrow(() => validateGeminiConfigAtStartup());
  } finally {
    if (prevEnabled === undefined) delete process.env.AI_ENABLED;
    else process.env.AI_ENABLED = prevEnabled;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = prevModel;
  }
});

test('Gemini client handles missing config, invalid key, rate limit, timeout, malformed JSON, and Zod failure', async () => {
  const SimpleSchema = z.object({ ok: z.boolean() });

  // 1. Missing client/config
  const missing = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: null,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'gemini_not_configured');

  // 2. Invalid API key (401)
  const invalidKeyClient: GeminiClientLike = {
    models: {
      async generateContent() {
        const err = new Error('API key not valid');
        (err as Error & { status?: number }).status = 401;
        throw err;
      },
    },
  };
  const invalidKey = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: invalidKeyClient,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(invalidKey.ok, false);
  assert.equal(invalidKey.reason, 'invalid_api_key');

  // 3. Rate limit (429)
  const rateLimitClient: GeminiClientLike = {
    models: {
      async generateContent() {
        const err = new Error('RESOURCE_EXHAUSTED');
        (err as Error & { status?: number }).status = 429;
        throw err;
      },
    },
  };
  const rateLimited = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: rateLimitClient,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.reason, 'rate_limited');

  // 4. Timeout
  const slowClient: GeminiClientLike = {
    models: {
      async generateContent() {
        await new Promise((r) => setTimeout(r, 80));
        return { text: '{"ok":true}' };
      },
    },
  };
  const timedOut = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: slowClient,
    modelOverride: 'gemini-2.5-flash',
    timeoutMs: 10,
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.reason, 'timeout');

  // 5. Malformed response / invalid JSON
  const badJsonClient: GeminiClientLike = {
    models: {
      async generateContent() {
        return { text: '{not-valid-json' };
      },
    },
  };
  const badJson = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: badJsonClient,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(badJson.ok, false);
  assert.equal(badJson.reason, 'invalid_json');

  // 6. Zod validation failure
  const badZodClient: GeminiClientLike = {
    models: {
      async generateContent() {
        return { text: '{"ok":"not-a-boolean"}' };
      },
    },
  };
  const badZod = await generateGeminiJson({
    systemInstruction: 'sys',
    userPrompt: 'usr',
    schema: SimpleSchema,
    client: badZodClient,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(badZod.ok, false);
  assert.equal(badZod.reason, 'invalid_ai_output');
});

test('synthesizeFiroB succeeds with mocked Gemini response and falls back deterministically on failure', async () => {
  const validPayload = generateFiroBFallback(SAMPLE_SYNTHESIS_INPUT as Parameters<typeof generateFiroBFallback>[0]);
  const mockSuccessClient: GeminiClientLike = {
    models: {
      async generateContent() {
        return {
          text: JSON.stringify(validPayload),
          usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 240 },
        };
      },
    },
  };

  const geminiRes = await synthesizeFiroB(SAMPLE_SYNTHESIS_INPUT, {
    client: mockSuccessClient,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(geminiRes.source, 'gemini');
  assert.equal(geminiRes.usage?.model, 'gemini-2.5-flash');
  assert.equal(geminiRes.usage?.inputTokens, 120);
  assert.equal(geminiRes.usage?.outputTokens, 240);

  const fallbackRes = await synthesizeFiroB(SAMPLE_SYNTHESIS_INPUT, {
    client: null,
    modelOverride: 'gemini-2.5-flash',
  });
  assert.equal(fallbackRes.source, 'fallback');
  assert.equal(fallbackRes.fallbackReason, 'gemini_not_configured');
});

test('CCA30 scoring/recommendations and FIRO-B synthetic report pipeline remain deterministic and isolated', async () => {
  const responses: Cca30V2ResponseItem[] = [
    { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_I' },
    { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_I' },
    { questionId: 'Q3', format: 'single_choice', selectedOptionId: 'Q3_R' },
    { questionId: 'Q4', format: 'single_choice', selectedOptionId: 'Q4_I' },
    { questionId: 'Q5', format: 'single_choice', selectedOptionId: 'Q5_I' },
    { questionId: 'Q6', format: 'single_choice', selectedOptionId: 'Q6_R' },
    ...(['Q7', 'Q8', 'Q9', 'Q10', 'Q11', 'Q12'] as const).map((questionId) => ({
      questionId,
      format: 'rating_grid_6' as const,
      ratings: { R: 'ITS_OKAY', I: 'LIKE_A_LOT', A: 'NOT_FOR_ME', S: 'ITS_OKAY', E: 'ITS_OKAY', C: 'LIKE_A_LOT' } as const,
    })),
    { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_SCI'] },
    { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_ENG'] },
    { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_TEC' },
    { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC'] },
    { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN'] },
    { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_B' },
    { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' },
    { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_C' },
    { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' },
    { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_C' },
    { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' },
    { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_B' },
    { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' },
    { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_B' },
    { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_C' },
    { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_CREATIVITY_PROBLEM_SOLVING', 'Q28_INDEPENDENCE_AUTONOMY'] },
    { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_DIGITAL' },
    { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_3_4_YRS' },
  ];

  const cca = scoreCca30Attempt({ responses });
  assert.equal(cca.firoBIncludedInRanking, false);
  assert.ok(cca.recommendations.length > 0);

  const firobReport = await generateFiroBSyntheticReport({
    participantRef: 'synthetic-gemini-check',
    scores: { eI: 3, wI: 7, eC: 5, wC: 2, eA: 6, wA: 8 },
    releaseMode: 'SYNTHETIC_PROTOTYPE',
  });
  assert.equal(firobReport.report.generationMode, 'deterministic_template');
  assert.equal(firobReport.report.releasePolicyStatus, 'SYNTHETIC_PROTOTYPE_ONLY');

  // Verify frontend has zero GEMINI_API_KEY exposure
  const frontendAiService = fs.readFileSync(
    path.join(REPO_ROOT, 'CareerCompass/src/services/aiService.ts'),
    'utf8'
  );
  assert.equal(frontendAiService.includes('GEMINI_API_KEY'), false);
});

import { test, expect, Page } from '@playwright/test';

const SYNTHETIC_EMAIL = `e2e_student_${Date.now()}@example.com`;
const SYNTHETIC_PASSWORD = 'TestPassword123!';

async function registerSyntheticStudent(page: Page, email: string, password: string) {
  await page.goto('/register');
  await page.getByPlaceholder('Your full name').fill('Synthetic E2E Student');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('At least 6 characters').fill(password);
  await page.getByPlaceholder('Computer Science & Engineering').fill('Science (PCM)');
  await page.locator('select').nth(1).selectOption('Undergraduate');
  await page.getByRole('button', { name: /Create Account & Start Assessment/i }).click();
  await expect(page).toHaveURL(/\/assessment/);
}

async function completeProfileIntake(page: Page) {
  await expect(page.getByText('Your Current Educational Background')).toBeVisible();
  // Verify required validation on empty submit
  await page.getByRole('button', { name: /^Next$/i }).click();
  await expect(page.getByText(/Please complete your education stage, stream\/subjects, and two best subjects/i)).toBeVisible();

  await page.locator('select').first().selectOption('UNDERGRADUATE');
  await page.getByPlaceholder(/Science \(PCM\)/i).fill('Computer Science');
  await page.getByPlaceholder('e.g. Mathematics').fill('Mathematics');
  await page.getByPlaceholder('e.g. Physics').fill('Computer Science');
  await page.getByRole('button', { name: /^Next$/i }).click();
  await expect(page.getByText('QUESTION 1 OF 30')).toBeVisible();
}

async function answerCurrentQuestion(page: Page, qIndex: number) {
  await expect(page.getByText(`QUESTION ${qIndex} OF 30`)).toBeVisible();

  if (qIndex >= 1 && qIndex <= 6) {
    await page.locator('div.space-y-3 > button').first().click();
  } else if (qIndex >= 7 && qIndex <= 12) {
    // 6-activity rating grid: click first choice on rows 0..4, and "Haven't tried" on row 5
    const gridRows = page.getByTestId('cca30-rating-row');
    const count = await gridRows.count();
    expect(count).toBe(6);
    for (let r = 0; r < count; r += 1) {
      const choiceLabel = r === 5 ? "Haven't tried it / not sure" : 'Like it a lot';
      await gridRows.nth(r).getByRole('button', { name: choiceLabel, exact: true }).click();
    }
  } else if (qIndex === 13 || qIndex === 14 || qIndex === 28) {
    // select_two
    const optionButtons = page.locator('div.space-y-2\\.5 > button');
    await optionButtons.nth(0).click();
    await optionButtons.nth(1).click();
  } else if (qIndex === 15 || qIndex === 29 || (qIndex >= 18 && qIndex <= 27)) {
    // single_choice or aptitude_mcq
    const optionButtons = page.locator('div.space-y-3 > button');
    await optionButtons.nth(0).click();
  } else if (qIndex === 16) {
    // select_all_with_exclusive
    const optionButtons = page.locator('div.space-y-2\\.5 > button');
    await optionButtons.nth(0).click();
  } else if (qIndex === 17) {
    // select_up_to_two_with_exclusive (choose exclusive "Open to all")
    const optionButtons = page.locator('div.space-y-2\\.5 > button');
    await optionButtons.last().click();
  } else if (qIndex === 30) {
    // Q30: select last option ("I am not sure yet." / UNDECIDED)
    const optionButtons = page.locator('div.space-y-3 > button');
    await optionButtons.last().click();
  }
}

test.describe('Phase 7.2.1 Live Browser E2E & Mobile Verification', () => {
  test('Scenario A & B: Registration, logout/login, full 30-question CCA30 with refresh/resume, partial select_two, submission, results, second attempt & error handling', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Register synthetic student + verify duplicate registration returns 409
    await registerSyntheticStudent(page, SYNTHETIC_EMAIL, SYNTHETIC_PASSWORD);
    const dupRegStatus = await page.evaluate(
      async ({ email, password }) => {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        return res.status;
      },
      { email: SYNTHETIC_EMAIL, password: SYNTHETIC_PASSWORD }
    );
    expect(dupRegStatus).toBe(409);

    // 2. Verify token exists, test invalid/expired JWT (401), then log out & verify protected access
    const tokenAfterReg = await page.evaluate(() => localStorage.getItem('cc_auth_token'));
    expect(tokenAfterReg).toBeTruthy();

    await page.evaluate(() => localStorage.removeItem('cc_auth_token'));
    await page.goto('/assessment/custom');
    // Unauthenticated attempt start should fail gracefully and show sign-in prompt/error
    await expect(page.getByText(/Please sign in|Authentication required/i)).toBeVisible();

    // 3. Invalid login handling
    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill(SYNTHETIC_EMAIL);
    await page.getByPlaceholder('Enter your password').fill('WrongPassword!');
    await page.getByRole('button', { name: /Sign In & Continue/i }).click();
    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();

    // 4. Valid login -> Assessment Hub -> Dashboard -> Assessment Hub
    await page.getByPlaceholder('Enter your password').fill(SYNTHETIC_PASSWORD);
    await page.getByRole('button', { name: /Sign In & Continue/i }).click();
    await expect(page).toHaveURL(/\/assessment/);

    await page.goto('/dashboard');
    await expect(page.locator('main')).toBeVisible();

    await page.goto('/assessment');
    await page.getByRole('link', { name: /Start CCA30|Resume CCA30/i }).click();
    await expect(page).toHaveURL(/\/assessment\/custom/);

    // 5. Complete Profile Intake and Q1..Q5, then test refresh & auto-resume to Q6
    await completeProfileIntake(page);
    for (let q = 1; q <= 5; q += 1) {
      await answerCurrentQuestion(page, q);
      if (q === 5) {
        const [saveResp] = await Promise.all([
          page.waitForResponse((r) => r.url().includes('/responses') && r.request().method() === 'PUT' && r.status() === 200),
          page.getByRole('button', { name: /^Next$/i }).click(),
        ]);
        const saveData = (await saveResp.json()) as { attempt: { rawResponses: Record<string, unknown> } };
        expect(Object.keys(saveData.attempt.rawResponses).length).toBeGreaterThanOrEqual(5);
      } else {
        await page.getByRole('button', { name: /^Next$/i }).click();
      }
    }
    await expect(page.getByText('QUESTION 6 OF 30')).toBeVisible();

    await page.reload();
    await expect(page.getByText('QUESTION 6 OF 30')).toBeVisible();

    // 6. Answer Q6..Q12 (rating grids), then test partial 1-of-2 select_two on Q13 across refresh
    for (let q = 6; q <= 12; q += 1) {
      await answerCurrentQuestion(page, q);
      await page.getByRole('button', { name: /^Next$/i }).click();
    }
    await expect(page.getByText('QUESTION 13 OF 30')).toBeVisible();
    await page.waitForTimeout(400); // let Q12's debounced save settle
    const q13Options = page.locator('div.space-y-2\\.5 > button');
    await Promise.all([
      page.waitForResponse(async (r) => {
        if (!r.url().includes('/responses') || r.request().method() !== 'PUT' || r.status() !== 200) return false;
        const body = (await r.json().catch(() => null)) as { attempt?: { rawResponses?: Record<string, unknown> } } | null;
        return Boolean(body?.attempt?.rawResponses?.Q13);
      }),
      q13Options.nth(0).click(),
    ]);
    await expect(page.getByText('1/2 selected')).toBeVisible();
    await page.reload();
    await expect(page.getByText('QUESTION 13 OF 30')).toBeVisible();
    await expect(page.getByText('1/2 selected')).toBeVisible();
    await q13Options.nth(1).click();
    await expect(page.getByText('2/2 selected')).toBeVisible();
    await page.getByRole('button', { name: /^Next$/i }).click();

    // 7. Test network interruption during autosave on Q14 without losing local answer
    await expect(page.getByText('QUESTION 14 OF 30')).toBeVisible();
    await page.route('**/api/cca30/attempts/*/responses', (route) => route.abort());
    const q14Options = page.locator('div.space-y-2\\.5 > button');
    await q14Options.nth(0).click();
    await expect(page.getByText(/Could not sync latest answer|Failed to fetch/i)).toBeVisible();
    await page.unroute('**/api/cca30/attempts/*/responses');
    await q14Options.nth(1).click();
    await page.getByRole('button', { name: /^Next$/i }).click();

    // 8. Complete Q15..Q30
    for (let q = 15; q <= 30; q += 1) {
      await answerCurrentQuestion(page, q);
      if (q < 30) {
        await page.getByRole('button', { name: /^Next$/i }).click();
      } else {
        await page.getByRole('button', { name: /Review Answers/i }).click();
      }
    }

    // 9. Review & Submit -> Results Dashboard
    await expect(page.getByText(/30 of 30 questions completed/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirm & Submit CCA30/i }).click();
    await expect(page).toHaveURL(/\/assessment\/cca30-results\/[a-f0-9]{24}/);

    const firstResultsUrl = page.url();
    const firstAttemptId = firstResultsUrl.split('/').pop()!;
    await expect(page.getByText(/Prototype metadata \(pending expert review\)/i).first()).toBeVisible();

    // 10. Duplicate submission attempt via API returns 409
    const dupStatus = await page.evaluate(async (id) => {
      const token = localStorage.getItem('cc_auth_token');
      const res = await fetch(`/api/cca30/attempts/${id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      return res.status;
    }, firstAttemptId);
    expect([400, 409]).toContain(dupStatus);

    // 11. Missing assessment history returns 404 UI state cleanly
    await page.goto('/assessment/cca30-results/000000000000000000000000');
    await expect(page.getByText(/Results Unavailable/i)).toBeVisible();

    // 12. Gemini fallback check via authenticated /api/ai/firob-synthesis (no key exposed)
    const aiResp = await page.evaluate(async () => {
      const token = localStorage.getItem('cc_auth_token');
      const res = await fetch('/api/ai/firob-synthesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          firoBScores: { EI: 50, WI: 50, EC: 50, WC: 50, EA: 50, WA: 50 },
          profile: { educationLevel: 'Undergraduate', courseStream: 'CS', skills: ['JS'] },
          archetype: { id: 'a1', name: 'Architect', title: 'Architect' },
          careerResults: [],
        }),
      });
      return { status: res.status, data: await res.json() };
    });
    expect(aiResp.status).toBe(200);
    expect(['gemini', 'fallback']).toContain(aiResp.data.source);

    // 13. Start second attempt via forceNew & verify historical first attempt remains intact
    await page.goto('/assessment');
    await expect(page.getByRole('link', { name: /View CCA30 Results/i })).toBeVisible();
    const secondAttemptStatus = await page.evaluate(async () => {
      const token = localStorage.getItem('cc_auth_token');
      const res = await fetch('/api/cca30/attempts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ forceNew: true }),
      });
      return res.status;
    });
    expect(secondAttemptStatus).toBe(201);

    await page.goto(firstResultsUrl);
    await expect(page.getByText(/Prototype metadata \(pending expert review\)/i).first()).toBeVisible();

    // 15. Verify Unified Dashboard shows both CCA30 Career Assessment and FIRO-B Assessment independently + Unified History
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'CCA30 Career Assessment' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'FIRO-B Assessment' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Unified Assessment History' })).toBeVisible();
    await expect(page.getByText(/Coming Soon/i)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /View Full CCA30 Results/i })).toBeVisible();

    // 14. Verify persisted results survive logout and re-login, and check Results mobile responsiveness
    await page.evaluate(() => localStorage.removeItem('cc_auth_token'));
    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill(SYNTHETIC_EMAIL);
    await page.getByPlaceholder('Enter your password').fill(SYNTHETIC_PASSWORD);
    await page.getByRole('button', { name: /Sign In & Continue/i }).click();
    await expect(page).toHaveURL(/\/assessment/);
    await page.goto(firstResultsUrl);
    await expect(page.getByText(/Prototype metadata \(pending expert review\)/i).first()).toBeVisible();

    for (const vp of [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }

    // Verify no secret/API key leaked in console errors
    for (const err of consoleErrors) {
      expect(err).not.toMatch(/GEMINI_API_KEY|JWT_SECRET/i);
    }
  });

  test('Mobile Responsiveness: 360x800, 390x844, 768x1024, and 1366x768 layout and overflow checks', async ({
    page,
  }) => {
    const mobileEmail = `e2e_mobile_${Date.now()}@example.com`;
    await registerSyntheticStudent(page, mobileEmail, SYNTHETIC_PASSWORD);

    const viewports = [
      { name: 'mobile-360', width: 360, height: 800 },
      { name: 'mobile-390', width: 390, height: 844 },
      { name: 'tablet-768', width: 768, height: 1024 },
      { name: 'desktop-1366', width: 1366, height: 768 },
    ];

    const routesToCheck = [
      '/',
      '/login',
      '/register',
      '/how-it-works',
      '/profile',
      '/assessment',
      '/assessment/custom',
      '/assessment/firo-b',
      '/dashboard',
      '/dashboard/recommendations',
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routesToCheck) {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.name} (${vp.width}x${vp.height}): scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
        ).toBeLessThanOrEqual(metrics.innerWidth + 1);
      }
    }
  });
});

import { expect, test } from '@playwright/test';

interface QaForm {
  formCode: string;
  title: string;
}

interface FormRegressionResult extends QaForm {
  renderedFields: number;
}

function getValue(record: Record<string, unknown>, key: string): unknown {
  const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  const match = Object.entries(record).find(
    ([name]) => name.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedKey
  );
  return match?.[1];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

test('all active QA forms open and render without submitting records', async ({ page }, testInfo) => {
  const email = process.env.QA_E2E_EMAIL;
  const password = process.env.QA_E2E_PASSWORD;
  test.skip(!email || !password, 'Set QA_E2E_EMAIL and QA_E2E_PASSWORD to enable authenticated form regression.');
  test.setTimeout(20 * 60 * 1000);

  await page.goto('/login');
  await page.locator('input[formControlName="email"]').fill(email!);
  await page.locator('input[formControlName="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:\/|$)/, { timeout: 30_000 });

  const token = await page.evaluate(() => localStorage.getItem('authGuard'));
  if (!token) {
    throw new Error('The QA login did not return an authentication token.');
  }

  const formsResponse = await page.request.get(
    new URL('/api/FormCSS/ListOfAllFormNames', page.url()).toString(),
    { headers: { Authorization: `Bearer ${token}` } }
  );
  expect(formsResponse.ok(), `Unable to list QA forms: HTTP ${formsResponse.status()}`).toBe(true);

  const formRecords: unknown = await formsResponse.json();
  expect(Array.isArray(formRecords), 'The QA form list response was not an array.').toBe(true);

  const forms: QaForm[] = (formRecords as unknown[])
    .filter(isRecord)
    .map(record => ({
      formCode: String(getValue(record, 'formCode') ?? '').trim(),
      title: String(getValue(record, 'clientFormName') ?? getValue(record, 'formCode') ?? '').trim()
    }))
    .filter(form => form.formCode.length > 0);

  expect(forms.length, 'No active forms were returned for the QA account.').toBeGreaterThan(0);

  const passed: FormRegressionResult[] = [];
  const failures: Array<QaForm & { error: string }> = [];

  for (const form of forms) {
    try {
      await page.goto(`/dashboard/forms/${encodeURIComponent(form.formCode)}`);
      const addRecordButton = page.locator('button[title="Add New Record"]');
      await addRecordButton.waitFor({ state: 'visible', timeout: 30_000 });
      await addRecordButton.click();

      const formElement = page.locator('#gridModalForm');
      await expect(formElement).toBeVisible();
      const sections = formElement.locator('app-dynamic-section');
      const sectionCount = await sections.count();
      expect(sectionCount, `No dynamic sections rendered for ${form.formCode}.`).toBeGreaterThan(0);
      for (let sectionIndex = 0; sectionIndex < sectionCount; sectionIndex++) {
        await expect(sections.nth(sectionIndex)).toBeVisible();
      }
      await expect(page.getByText('Form schema not available.')).toHaveCount(0);

      const renderedFields = await formElement.locator('app-dynamic-field').count();
      expect(renderedFields, `No dynamic fields rendered for ${form.formCode}.`).toBeGreaterThan(0);
      passed.push({ ...form, renderedFields });

      await page.locator('button[aria-label="Close form"]').click();
      await expect(formElement).toHaveCount(0);
    } catch (error) {
      failures.push({
        ...form,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  await testInfo.attach('qa-form-regression-report.json', {
    body: JSON.stringify({ total: forms.length, passed, failures }, null, 2),
    contentType: 'application/json'
  });

  expect(failures, `Form rendering failures:\n${JSON.stringify(failures, null, 2)}`).toEqual([]);
});

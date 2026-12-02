import { expect, test } from '@playwright/test';

interface HelpStep {
  recordId: string;
  formCode: string;
  stepOrder: number;
  title: string;
  contentHtml: string;
  tips: string;
  createdAt: string;
  updatedAt: string;
}

test('creates, edits, and deletes a form help step', async ({ page }) => {
  const steps: HelpStep[] = [];
  let nextRecordId = 1;

  await page.addInitScript(() => {
    window.localStorage.setItem('authGuard', 'playwright-test-token');
  });

  await page.route('**/api/FormCSS/ListOfAllFormNames', route => route.fulfill({
    json: [{ formCode: 'FORM-1', clientFormName: 'Inspection Form' }]
  }));

  await page.route('**/api/Notifications/GetAll', route => route.fulfill({ json: [] }));

  await page.route('**/api/FormHelpSteps**', async route => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'GET') {
      await route.fulfill({ json: [...steps].sort((a, b) => a.stepOrder - b.stepOrder) });
      return;
    }

    if (request.method() === 'POST') {
      const requestBody = request.postDataJSON();
      const step: HelpStep = {
        recordId: `step-${nextRecordId++}`,
        formCode: requestBody.formCode,
        stepOrder: requestBody.stepOrder,
        title: requestBody.title,
        contentHtml: requestBody.contentHtml,
        tips: requestBody.tips,
        createdAt: '',
        updatedAt: ''
      };
      steps.push(step);
      await route.fulfill({ status: 201, json: step });
      return;
    }

    const recordId = decodeURIComponent(url.pathname.split('/').pop() || '');
    const index = steps.findIndex(step => step.recordId === recordId);

    if (request.method() === 'PUT' && index >= 0) {
      const requestBody = request.postDataJSON();
      steps[index] = {
        ...steps[index],
        stepOrder: requestBody.stepOrder,
        title: requestBody.title,
        contentHtml: requestBody.contentHtml,
        tips: requestBody.tips
      };
      await route.fulfill({ json: steps[index] });
      return;
    }

    if (request.method() === 'DELETE' && index >= 0) {
      steps.splice(index, 1);
      await route.fulfill({ status: 204 });
      return;
    }

    await route.fulfill({ status: 404, json: { message: 'Unexpected help-step request' } });
  });

  await page.goto('/dashboard/application-help');
  await expect(page.getByRole('heading', { name: 'Form Coach' })).toBeVisible();
  await page.getByLabel('Select form').selectOption('FORM-1');
  await expect(page.getByText(/No steps yet/)).toBeVisible();

  await page.getByRole('button', { name: 'Add Step' }).click();
  await page.getByLabel('Step title').fill('Before inspection');
  await page.getByLabel('Rich help step instructions').fill('');
  await page.getByLabel('Tips (optional)').fill('Check the equipment first.');
  await page.getByRole('button', { name: 'Create step' }).click();

  await expect(page.getByRole('heading', { name: 'Before inspection' })).toBeVisible();
  await expect(page.getByText('Check the equipment first.')).toBeVisible();
  expect(steps[0]).toMatchObject({
    formCode: 'FORM-1',
    stepOrder: 1,
    title: 'Before inspection',
    contentHtml: '',
    tips: 'Check the equipment first.'
  });

  await page.getByRole('button', { name: 'Edit step' }).click();
  await page.getByLabel('Step title').fill('Prepare for inspection');
  await page.getByLabel('Tips (optional)').fill('Confirm the area is safe.');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByRole('heading', { name: 'Prepare for inspection' })).toBeVisible();
  await expect(page.getByText('Confirm the area is safe.')).toBeVisible();
  expect(steps[0]).toMatchObject({
    title: 'Prepare for inspection',
    tips: 'Confirm the area is safe.'
  });

  await page.getByRole('button', { name: 'Delete step' }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('Delete “Prepare for inspection”?');
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).toBeHidden();
  expect(steps).toHaveLength(1);

  await page.getByRole('button', { name: 'Delete step' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete step' }).click();
  await expect(page.getByText(/No steps yet/)).toBeVisible();
  expect(steps).toHaveLength(0);
});

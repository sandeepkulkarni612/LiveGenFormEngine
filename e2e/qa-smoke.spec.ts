import { expect, test } from '@playwright/test';

test('QA API status endpoint responds after deployment', async ({ request }) => {
  const response = await request.get('/api/status');
  expect(response.status()).toBe(200);
  expect(await response.text()).toBe('App Started');
});

test('QA serves the Angular application', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('app-root')).toBeAttached();
});

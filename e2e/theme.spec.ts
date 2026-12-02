import { expect, test } from '@playwright/test';

test('toggles and restores the dashboard theme while keeping form content light', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('authGuard', 'playwright-test-token');
    if (!window.localStorage.getItem('livegen-theme')) {
      window.localStorage.setItem('livegen-theme', 'light');
    }
  });

  await page.route('**/api/FormCSS/ListOfAllFormNames', route => route.fulfill({
    json: [{ formCode: 'FORM-1', clientFormName: 'Inspection Form' }]
  }));
  await page.route('**/api/Notifications/GetAll', route => route.fulfill({ json: [] }));
  await page.route('**/api/FormHelpSteps**', route => route.fulfill({ json: [] }));

  await page.goto('/dashboard/application-help');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true');

  const colors = await page.locator('app-main-layout').evaluate(layout => {
    const darkSurface = document.createElement('div');
    darkSurface.className = 'bg-white';
    const darkTextProbe = document.createElement('div');
    darkTextProbe.className = 'text-gray-900';
    const lightForm = document.createElement('div');
    lightForm.className = 'theme-light';
    lightForm.innerHTML = '<div class="bg-white text-gray-900"></div>';
    layout.append(darkSurface, darkTextProbe, lightForm);

    return {
      darkSurface: getComputedStyle(darkSurface).backgroundColor,
      darkText: getComputedStyle(darkTextProbe).color,
      lightSurface: getComputedStyle(lightForm.firstElementChild!).backgroundColor,
      lightText: getComputedStyle(lightForm.firstElementChild!).color
    };
  });

  expect(colors.darkSurface).toBe('rgb(30, 41, 59)');
  expect(colors.darkText).toBe('rgb(248, 250, 252)');
  expect(colors.lightSurface).toBe('rgb(255, 255, 255)');
  expect(colors.lightText).not.toBe(colors.darkText);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

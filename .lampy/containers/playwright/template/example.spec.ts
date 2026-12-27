/**
 * サンプルテスト（書き換えるか、消して使ってください）
 * 書き方: https://playwright.dev/docs/writing-tests
 */
import { test, expect } from '@playwright/test';

test('トップページが表示される', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator('body')).toBeVisible();
});

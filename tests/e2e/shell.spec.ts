import { test, expect } from '@playwright/test'
test.describe('authenticated shell', () => {
  test.skip(
    !process.env.E2E_BASE_URL,
    'requires a configured Trackline database and Workspace login',
  )
  test('exposes keyboard-first controls', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '本機開發登入' }).click()
    await expect(page.getByText('Trackline')).toBeVisible()
    await page.keyboard.press('Meta+k')
    await expect(page.getByPlaceholder('搜尋或建立 issue…')).toBeVisible()
  })
})

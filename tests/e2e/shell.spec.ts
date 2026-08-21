import { test, expect } from '@playwright/test'
test.describe('authenticated shell', () => {
  test.skip(
    !process.env.E2E_BASE_URL,
    'requires a configured Trackline database and Workspace login',
  )
  test('exposes keyboard-first controls in either supported locale', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem('trackline.locale', 'en'),
    )
    await page.goto('/')
    await page.getByRole('button', { name: 'Development sign in' }).click()
    await expect(page.getByText('Trackline')).toBeVisible()
    await page.getByLabel('Language').selectOption('zh-TW')
    await expect(page.getByRole('button', { name: '建立 issue' })).toBeVisible()
    await page.keyboard.press('Meta+k')
    await expect(page.getByPlaceholder('搜尋或建立 issue…')).toBeVisible()
  })
})

import { expect, test } from '@playwright/test'

test('loads 3D Citadel with zero console/page errors and opens/closes Settings cleanly', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })

  await page.goto('/')

  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  expect(box?.width ?? 0).toBeGreaterThan(300)
  expect(box?.height ?? 0).toBeGreaterThan(300)

  await expect(page.locator('#open-campaign-btn')).toBeVisible()
  await expect(page.locator('.resource-strip')).toContainText('Thành')

  await page.locator('#open-settings-btn').click()
  await expect(page.locator('#settings-language-vi')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')

  await page.locator('#settings-close-btn').click()
  await expect(page.locator('#settings-close-btn')).not.toBeVisible()

  expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
  expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
})

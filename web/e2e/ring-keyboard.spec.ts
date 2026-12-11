import { expect, test } from '@playwright/test'
import { fakeApi } from './fakeApi.ts'

test('plans a task on the ring with the keyboard alone', async ({ page }) => {
  await fakeApi(page)
  await page.goto('/areas/1/plan?date=2026-12-14')
  const pump = page.getByRole('slider', { name: 'Borehole pump' })
  const status = page.getByRole('main').getByRole('status')
  await expect(pump).toHaveAttribute('aria-valuetext', '06:00 to 07:00, with power')

  // Reach the task the way a keyboard user would.
  for (let i = 0; i < 40 && !(await pump.evaluate((el) => el.matches(':focus'))); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(pump).toBeFocused()

  // Four steps of 15 minutes show at once and are saved as one move.
  const saved = page.waitForRequest((request) => request.method() === 'PATCH')
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await expect(pump).toHaveAttribute('aria-valuetext', '07:00 to 08:00, with power')
  expect((await saved).postDataJSON()).toEqual({ start: 420, minutes: 60 })
  await expect(page.getByRole('row', { name: /Borehole pump/ })).toContainText('07:00–08:00')

  await page.keyboard.press('Shift+ArrowLeft')
  await expect(pump).toHaveAttribute('aria-valuetext', '07:00 to 07:45, with power')

  await page.keyboard.press('s')
  await expect(status).toHaveText('Borehole pump moved to 17:00 to 17:45, with power.')
  await expect(pump).toHaveAttribute('aria-valuetext', '17:00 to 17:45, with power')
  await expect(pump).toBeFocused()

  await page.keyboard.press('Delete')
  await expect(pump).toHaveCount(0)
  await expect(page.getByRole('group', { name: /^24-hour clock/ })).toBeFocused()
  await expect(page.getByText('Removed Borehole pump (17:00–17:45).')).toBeVisible()
  await expect(
    page.getByText('Nothing planned for this day yet. Add a task below, then move it around the clock.'),
  ).toBeVisible()
})

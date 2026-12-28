import type { Page } from 'playwright'

export async function openDisplay(page: Page) {
  await page.getByRole('button', { name: /^Display · / }).click()
  await page.getByRole('dialog', { name: 'Display' }).waitFor()
}
export async function closeDisplay(page: Page) {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: 'Display' }).waitFor({ state: 'hidden' })
}
export async function displayClick(page: Page, name: string) {
  await openDisplay(page)
  await page.getByRole(name.endsWith(' view') ? 'radio' : 'switch', { name, exact: true }).click()
  await closeDisplay(page)
}

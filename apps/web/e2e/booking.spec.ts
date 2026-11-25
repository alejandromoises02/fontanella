import { expect, test } from '@playwright/test';

function nextBusinessDayInArgentina(): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());
  const date = new Date(`${today}T00:00:00.000Z`);
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  return date.toISOString().slice(0, 10);
}

test('a client books a free slot and sees it as their booking', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Ana Torres/ }).click();
  await expect(page.getByRole('heading', { name: 'Reservar una sala' })).toBeVisible();

  await page.goto(`/?date=${nextBusinessDayInArgentina()}`);
  const grid = page.getByRole('region', { name: 'Disponibilidad' });
  const slot = grid.getByRole('button').first();
  const slotLabel = await slot.getAttribute('aria-label');
  expect(slotLabel).toMatch(/^.+, \d{2}:\d{2}$/);

  await slot.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar reserva' }).click();

  await expect(page.getByText('Reserva confirmada')).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(grid.getByText('Tu reserva')).toBeVisible();
  await expect(grid.getByRole('button', { name: slotLabel ?? '' })).toHaveCount(0);
});

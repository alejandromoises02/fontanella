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

test('a client cancels a booking and the slot is free again', async ({ page }) => {
  const date = nextBusinessDayInArgentina();
  await page.goto('/login');
  await page.getByRole('button', { name: /Ana Torres/ }).click();
  await expect(page.getByRole('heading', { name: 'Reservar una sala' })).toBeVisible();

  await page.goto(`/?date=${date}`);
  const grid = page.getByRole('region', { name: 'Disponibilidad' });
  await grid.getByRole('button', { name: 'Focus, 09:00' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar reserva' }).click();
  await expect(
    grid.getByRole('button', { name: 'Tu reserva, Focus, de 09:00 a 09:30' }),
  ).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Secciones' })
    .getByRole('link', { name: 'Mis reservas' })
    .click();
  const booking = page
    .getByRole('list', { name: 'Reservas' })
    .getByRole('listitem')
    .filter({ hasText: 'Focus' })
    .filter({ hasText: '09:00 a 09:30' });
  await booking.getByRole('button', { name: 'Cancelar reserva' }).click();
  await page
    .getByRole('dialog', { name: 'Cancelar reserva' })
    .getByRole('button', { name: 'Cancelar reserva' })
    .click();

  await expect(page.getByText('Reserva cancelada')).toBeVisible();
  await expect(page.getByText('Focus vuelve a estar disponible de 09:00 a 09:30.')).toBeVisible();
  await expect(booking).toHaveCount(0);

  await page.goto(`/?date=${date}`);
  await expect(grid.getByRole('button', { name: 'Focus, 09:00' })).toBeVisible();
});

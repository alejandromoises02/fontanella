import { expect, test } from '@playwright/test';
import { ADMIN_SESSION, CLIENT_SESSION } from './sessions';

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

test('the administrator cancels a booking with a reason and the client sees it', async ({
  browser,
}) => {
  const date = nextBusinessDayInArgentina();
  const reason = 'Mantenimiento de urgencia';
  const clientContext = await browser.newContext({ storageState: CLIENT_SESSION });
  const adminContext = await browser.newContext({ storageState: ADMIN_SESSION });
  const client = await clientContext.newPage();
  const admin = await adminContext.newPage();

  await client.goto(`/?date=${date}`);
  const grid = client.getByRole('region', { name: 'Disponibilidad' });
  await grid.getByRole('button', { name: 'Studio, 14:00' }).click();
  await client.getByRole('dialog').getByRole('button', { name: 'Confirmar reserva' }).click();
  await expect(
    grid.getByRole('button', { name: 'Tu reserva, Studio, de 14:00 a 14:30' }),
  ).toBeVisible();

  await admin.goto(`/admin?from=${date}&to=${date}`);
  const row = admin
    .getByRole('table', { name: 'Reservas' })
    .getByRole('row')
    .filter({ hasText: 'Studio' })
    .filter({ hasText: '14:00 a 14:30' })
    .filter({ hasText: 'Atlas Consulting' });
  await expect(row).toContainText('Confirmada');
  await row.getByRole('button', { name: 'Cancelar' }).click();
  const dialog = admin.getByRole('dialog', { name: 'Cancelar reserva' });
  await dialog.getByRole('textbox', { name: 'Motivo' }).fill(reason);
  await dialog.getByRole('button', { name: 'Cancelar reserva' }).click();
  await expect(admin.getByText('Reserva cancelada')).toBeVisible();
  await expect(row).toContainText('Cancelada');
  await expect(row).toContainText(reason);

  await client.goto('/my-bookings?view=cancelled');
  const cancelled = client
    .getByRole('list', { name: 'Reservas' })
    .getByRole('listitem')
    .filter({ hasText: 'Studio' })
    .filter({ hasText: '14:00 a 14:30' });
  await expect(cancelled).toContainText('Cancelada por la administración');
  await expect(cancelled).toContainText(reason);

  await clientContext.close();
  await adminContext.close();
});

import { expect, test, type Locator, type Page } from '@playwright/test';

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

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Element is not visible');
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragBetween(page: Page, from: Locator, to: Locator) {
  const viewportHeight = page.viewportSize()?.height ?? 720;
  const start = await center(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, viewportHeight - 8, { steps: 10 });
  await expect
    .poll(
      async () => {
        const box = await to.boundingBox();
        return box !== null && box.y + box.height < viewportHeight - 60;
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  await page.mouse.move(start.x, viewportHeight / 2, { steps: 4 });
  const end = await center(to);
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();
}

test('a client drags over free slots and books the dragged range', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Ana Torres/ }).click();
  await expect(page.getByRole('heading', { name: 'Reservar una sala' })).toBeVisible();

  await page.goto(`/?date=${nextBusinessDayInArgentina()}`);
  const grid = page.getByRole('region', { name: 'Disponibilidad' });
  await dragBetween(
    page,
    grid.getByRole('button', { name: 'Studio, 08:30' }),
    grid.getByRole('button', { name: 'Studio, 15:30' }),
  );

  const dialog = page.getByRole('dialog', { name: 'Reservar Studio' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('08:30', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: 'Fin' })).toHaveValue('16:00');
  await dialog.getByRole('button', { name: 'Confirmar reserva' }).click();

  await expect(page.getByText('Studio, de 08:30 a 16:00')).toBeVisible();
  await expect(grid.getByText('08:30 a 16:00')).toBeVisible();
});

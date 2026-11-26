import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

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

async function login(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /Ana Torres/ }).tap();
  await expect(page.getByRole('heading', { name: 'Reservar una sala' })).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test('a client books a slot in another room with taps on a phone', async ({ page }) => {
  await login(page);
  await page.goto(`/?date=${nextBusinessDayInArgentina()}`);

  const grid = page.getByRole('region', { name: 'Disponibilidad' });
  await grid.getByRole('tab', { name: /Focus/ }).tap();
  await expect(grid.getByRole('tab', { name: /Focus/ })).toHaveAttribute('aria-selected', 'true');

  const slot = grid.getByRole('button', { name: /^Focus, \d{2}:\d{2}$/ }).first();
  const slotLabel = await slot.getAttribute('aria-label');
  const start = slotLabel?.split(', ')[1] ?? '';
  await slot.tap();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(start)).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar reserva' }).tap();

  await expect(page.getByText('Reserva confirmada')).toBeVisible();
  await expect(grid.getByRole('button', { name: slotLabel ?? '' })).toHaveCount(0);
});

test('the booking and my bookings pages do not overflow horizontally', async ({ page }) => {
  await login(page);
  await expect(page.getByRole('region', { name: 'Disponibilidad' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('contentinfo').getByRole('link', { name: 'Mis reservas' }).tap();
  await expect(page.getByRole('heading', { name: 'Mis reservas' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Reservas' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the header and the bottom bar stay visible while the content scrolls', async ({ page }) => {
  await login(page);
  await page.goto(`/?date=${nextBusinessDayInArgentina()}`);

  const grid = page.getByRole('region', { name: 'Disponibilidad' });
  await expect(grid).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

  const header = page.getByRole('banner');
  const footer = page.getByRole('contentinfo');
  await expect(header).toBeInViewport();
  await expect(footer).toBeInViewport();

  const lastRow = grid.getByText('19:30', { exact: true });
  const rowBox = await lastRow.boundingBox();
  const footerBox = await footer.boundingBox();
  const headerBox = await header.boundingBox();
  expect(headerBox?.y).toBe(0);
  expect(footerBox && footerBox.y + footerBox.height).toBe(844);
  expect(rowBox && footerBox && rowBox.y + rowBox.height).toBeLessThanOrEqual(footerBox?.y ?? 0);
});

test('the account menu opens inside the screen without widening the page', async ({ page }) => {
  await login(page);
  await expect(page.getByRole('region', { name: 'Disponibilidad' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 250));

  await page.getByRole('button', { name: 'Cuenta' }).tap();

  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible();
  const box = await menu.boundingBox();
  expect(box && box.x).toBeGreaterThanOrEqual(0);
  expect(box && box.x + box.width).toBeLessThanOrEqual(390);
  await expectNoHorizontalOverflow(page);
  await expect(page.getByRole('contentinfo')).toBeInViewport();
});

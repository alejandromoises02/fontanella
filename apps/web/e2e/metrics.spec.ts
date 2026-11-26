import { expect, test } from '@playwright/test';
import { ADMIN_SESSION } from './sessions';

test.use({ storageState: ADMIN_SESSION });

test('the administrator sees the customer segments of the demo history', async ({ page }) => {
  await page.goto('/admin/metrics');

  const segments = page.getByRole('region', { name: 'Segmentos de clientes' });
  await expect(segments.getByRole('article', { name: 'Top' })).toContainText('Atlas Consulting');
  await expect(segments.getByRole('article', { name: 'En caída' })).toContainText(
    'Brightline Studio',
  );
  await expect(segments.getByRole('article', { name: 'Bajo uso' })).toContainText('Cedar Legal');
  await expect(segments.getByRole('article', { name: 'Alta cancelación' })).toContainText(
    'Driftwood Logistics',
  );
  await expect(page.getByRole('grid', { name: 'Ocupación por día y horario' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the metrics page does not overflow horizontally', async ({ page }) => {
    await page.goto('/admin/metrics');
    await expect(page.getByRole('article', { name: 'Top' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

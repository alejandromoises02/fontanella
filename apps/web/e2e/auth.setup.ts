import { expect, test as setup } from '@playwright/test';
import { ADMIN_SESSION, CLIENT_SESSION } from './sessions';

setup('log in as a client', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Ana Torres/ }).click();
  await expect(page.getByRole('heading', { name: 'Reservar una sala' })).toBeVisible();
  await page.context().storageState({ path: CLIENT_SESSION });
});

setup('log in as the administrator', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /^Admin/ }).click();
  await expect(page.getByRole('heading', { name: 'Reservas' })).toBeVisible();
  await page.context().storageState({ path: ADMIN_SESSION });
});

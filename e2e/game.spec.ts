import { test, expect } from '@playwright/test';

test('homepage, garage, all cars, help, online and settings work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'THE MOUNTAIN IS YOURS.' })).toBeVisible();
  await expect(page.locator('.car-preview canvas')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'ONLINE SOON' }).click();
  await expect(page.getByRole('dialog', { name: 'Online mode coming soon' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByLabel('MASTER VOLUME').fill('72');
  await page.getByRole('button', { name: 'LOW', exact: true }).click();
  await page.getByRole('switch', { name: 'Camera shake' }).click();
  await page.getByRole('button', { name: 'LOOKING GOOD' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByLabel('MASTER VOLUME')).toHaveValue('72');
  await expect(page.getByRole('switch', { name: 'Camera shake' })).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'HOW TO PLAY' }).click();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
  for (const code of ['FC3S', 'FD3S', 'BNR32', 'AE86']) {
    const names = { FC3S: '02 MAZDA SAVANNA RX-7', FD3S: '03 MAZDA RX-7 TYPE R', BNR32: '04 NISSAN SKYLINE GT-R', AE86: '01 TOYOTA AE86 TRUENO' };
    await page.getByRole('button', { name: names[code as keyof typeof names] }).click();
    await expect(page.locator('.garage-info h1')).toContainText(code);
  }
  await page.screenshot({ path: 'test-results/garage-desktop.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('driving, shifting, pause, recovery, settings and restarting work', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
  await page.getByRole('button', { name: 'TAKE IT TO AKINA' }).click();
  await expect(page.getByLabel('3D driving view of Mt. Akina')).toBeVisible();
  await expect(page.getByTestId('gear')).toHaveText('1');
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await page.getByTestId('speed').textContent())).toBeGreaterThan(28);
  await page.keyboard.press('e');
  await expect(page.getByTestId('gear')).toHaveText('2');
  await page.keyboard.up('w');
  await page.screenshot({ path: 'test-results/driving-desktop.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Driving paused' })).toBeVisible();
  await page.waitForTimeout(200);
  const speed = await page.getByTestId('speed').textContent();
  await page.keyboard.down('w'); await page.waitForTimeout(400); await page.keyboard.up('w');
  await expect(page.getByTestId('speed')).toHaveText(speed!);
  await page.getByRole('button', { name: 'SETTINGS', exact: true }).click();
  await page.getByLabel('MASTER VOLUME').fill('0');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Driving paused' })).toBeVisible();
  await page.getByRole('button', { name: 'RECOVER CAR' }).click();
  await expect(page.getByTestId('gear')).toHaveText('1');
  await expect(page.getByTestId('speed')).toHaveText('000');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'GARAGE', exact: true }).click();
  await expect(page.locator('.game-canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'TAKE IT TO AKINA' }).click();
  await expect(page.locator('.game-canvas canvas')).toHaveCount(1);
  await expect(page.getByTestId('speed')).toHaveText('000');
  expect(errors).toEqual([]);
});

test('mobile menus fit and remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'PLAY SOLO', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
  await page.getByRole('button', { name: 'Open settings' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.getByRole('button', { name: 'TAKE IT TO AKINA' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('handbrake drifts earn points, records persist, and focus loss pauses safely', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Select RX-7 TYPE R' }).click();
  await page.getByRole('button', { name: 'TAKE IT TO AKINA' }).click();
  await page.keyboard.down('w'); await page.keyboard.press('e');
  await expect.poll(async () => Number(await page.getByTestId('speed').textContent())).toBeGreaterThan(45);
  await page.keyboard.down('d'); await page.keyboard.down('Space');
  await expect(page.locator('.drift-display')).toHaveClass(/visible/);
  await page.screenshot({ path: 'test-results/drifting-desktop.png' });
  await page.keyboard.up('Space'); await page.keyboard.up('d'); await page.keyboard.up('w');
  await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('blur')); });
  await expect(page.getByRole('dialog', { name: 'Driving paused' })).toBeVisible();
  await page.getByRole('button', { name: 'GARAGE', exact: true }).click();
  await expect.poll(async () => Number((await page.locator('.garage-record strong').textContent())?.replace(/[^0-9]/g, ''))).toBeGreaterThan(0);
  const best = await page.locator('.garage-record strong').textContent();
  await page.reload();
  await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
  await expect(page.locator('.garage-info h1')).toContainText('FD3S');
  await expect(page.locator('.garage-record strong')).toHaveText(best!);
  expect(errors).toEqual([]);
});

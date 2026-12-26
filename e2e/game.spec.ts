import { test, expect } from '@playwright/test';

test('homepage, garage, all cars, help, online and settings work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'THE MOUNTAIN IS YOURS.' })).toBeVisible();
  await expect(page.locator('.car-preview canvas')).toHaveCount(6);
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
  for (const [code, name] of [
    ['FC3S', '02 MAZDA SAVANNA RX-7'], ['FD3S', '03 MAZDA RX-7 TYPE R'],
    ['BNR32', '04 NISSAN SKYLINE GT-R'], ['AE86', '01 TOYOTA AE86 TRUENO'],
    ['BNR32-LP', '05 NISSAN SKYLINE GT-R LP'], ['FC3S-LP', '06 MAZDA SAVANNA RX-7 LP'],
  ]) {
    await page.getByRole('button', { name }).click();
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

test('all six cars can drive and the mountain map asset loads', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  expect((await page.request.get('/maps/akina-night.glb')).ok()).toBeTruthy();
  await page.goto('/');
  await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
  for (const name of ['AE86 TRUENO', 'SAVANNA RX-7', 'RX-7 TYPE R', 'SKYLINE GT-R', 'SKYLINE GT-R LP', 'SAVANNA RX-7 LP']) {
    await page.getByRole('button', { name: new RegExp(name) }).last().click();
    await expect(page.locator('.large-preview canvas')).toBeVisible();
    await expect(page.locator('.large-preview canvas')).toHaveAttribute('data-car-ready', 'true');
    await page.getByRole('button', { name: 'TAKE IT TO AKINA' }).click();
    await expect(page.getByLabel('3D driving view of Mt. Akina')).toBeVisible();
    await expect(page.getByLabel('3D driving view of Mt. Akina')).toHaveAttribute('data-car-ready', 'true');
    await page.keyboard.down('w');
    await expect.poll(async () => Number(await page.getByTestId('speed').textContent())).toBeGreaterThan(20);
    await page.keyboard.down('d'); await page.waitForTimeout(300);
    await page.keyboard.up('d'); await page.keyboard.up('w');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'GARAGE', exact: true }).click();
  }
  expect(errors).toEqual([]);
});

test('low-poly R32 and RX-7 keep four steerable wheel pivots and brake lights', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { createLowPolyCarModel } = await import('/src/game/low-poly-cars.ts');
    const { disposeObject } = await import('/src/game/dispose.ts');
    const output = [];
    for (const id of ['r32-low', 'rx7-low'] as const) {
      const scene = new THREE.Scene(), car = createLowPolyCarModel(id);
      car.position.set(200, 195, 80); car.rotation.y = 2.4; scene.add(car); scene.updateMatrixWorld(true);
      await car.userData.ready; car.updateMatrixWorld(true);
      const positions = car.userData.frontPivots.map((pivot: THREE.Group) => car.worldToLocal(pivot.getWorldPosition(new THREE.Vector3())).toArray());
      output.push({ id, positions, wheels: car.userData.wheels.length, brakeLights: car.userData.brakeLights.length });
      disposeObject(scene);
    }
    return output;
  });
  for (const car of result) {
    expect(car.wheels).toBe(4); expect(car.brakeLights).toBeGreaterThan(0); expect(car.positions).toHaveLength(2);
    for (const [x, y, z] of car.positions) {
      expect(Math.abs(x)).toBeGreaterThan(.5); expect(Math.abs(x)).toBeLessThan(1);
      expect(y).toBeGreaterThan(.25); expect(y).toBeLessThan(.45);
      expect(z).toBeGreaterThan(1); expect(z).toBeLessThan(1.8);
    }
  }
});

test('R32 model keeps its wheel pivots local after loading in a rotated, translated scene', async ({ page }) => {
  await page.goto('/tools/r32-review.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.card img')).toHaveCount(4);
  const result = await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { createR32Model } = await import('/src/game/r32.ts');
    const { disposeObject } = await import('/src/game/dispose.ts');
    const scene = new THREE.Scene(), car = createR32Model();
    car.position.set(200, 195, 80); car.rotation.y = 2.4; scene.add(car); scene.updateMatrixWorld(true);
    await car.userData.ready;
    car.updateMatrixWorld(true);
    const positions = car.userData.frontPivots.map((pivot: THREE.Group) => car.worldToLocal(pivot.getWorldPosition(new THREE.Vector3())).toArray());
    const wheelCount = car.userData.wheels.length;
    const frontCount = positions.length;
    disposeObject(scene);
    return { positions, wheelCount, frontCount };
  });
  expect(result.wheelCount).toBe(4);
  expect(result.frontCount).toBe(2);
  for (const [x, y, z] of result.positions) {
    expect(Math.abs(x)).toBeGreaterThan(.5); expect(Math.abs(x)).toBeLessThan(1);
    expect(y).toBeGreaterThan(.25); expect(y).toBeLessThan(.45);
    expect(z).toBeGreaterThan(1); expect(z).toBeLessThan(1.6);
  }
});

test('AE86 and FD retain four local wheel pivots and rear brake materials', async ({ page }) => {
  await page.goto('/tools/car-review.html?car=ae86');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const results = await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { createDetailedCarModel } = await import('/src/game/detailed-cars.ts');
    const { disposeObject } = await import('/src/game/dispose.ts');
    const output = [];
    for (const id of ['ae86', 'fd'] as const) {
      const scene = new THREE.Scene(), car = createDetailedCarModel(id);
      car.position.set(200, 195, 80); car.rotation.y = 2.4; scene.add(car); scene.updateMatrixWorld(true);
      await car.userData.ready; car.updateMatrixWorld(true);
      const positions = car.userData.frontPivots.map((pivot: THREE.Group) => car.worldToLocal(pivot.getWorldPosition(new THREE.Vector3())).toArray());
      const windows = car.getObjectByName('CarBody_Windows_0') as THREE.Mesh | undefined;
      const windowMaterials = windows ? Array.isArray(windows.material) ? windows.material : [windows.material] : [];
      output.push({
        id, positions, wheels: car.userData.wheels.length, rearLights: car.userData.emissiveBrakeLights.length,
        interiorParts: car.getObjectByName('AE86 interior')?.children.length ?? 0,
        tintedGlass: windowMaterials.some(material => material.name === 'Windows' && material.transparent),
      });
      disposeObject(scene);
    }
    return output;
  });
  for (const car of results) {
    expect(car.wheels).toBe(4); expect(car.rearLights).toBeGreaterThan(0); expect(car.positions).toHaveLength(2);
    if (car.id === 'ae86') {
      expect(car.interiorParts).toBeGreaterThan(30);
      expect(car.tintedGlass).toBe(true);
    }
    for (const [x, y, z] of car.positions) {
      expect(Math.abs(x)).toBeGreaterThan(.45); expect(Math.abs(x)).toBeLessThan(1);
      expect(y).toBeGreaterThan(.2); expect(y).toBeLessThan(.5);
      expect(z).toBeGreaterThan(.8); expect(z).toBeLessThan(1.6);
    }
  }
  await page.screenshot({ path: 'test-results/ae86-detailed-review.png', fullPage: true });
});

for (const [id, filename] of [['r32', 'r32-gtr-david-holiday'], ['ae86', 'ae86-martin-trafas'], ['fd', 'fd-wallon']] as const) {
  test(`a missing ${id} asset reports a model loading error rather than a WebGL error`, async ({ page }) => {
    await page.route(`**/*${filename}*.glb*`, route => route.request().resourceType() === 'fetch' ? route.abort() : route.continue());
    await page.addInitScript(selectedCar => localStorage.setItem('initial-drift-v1', JSON.stringify({ version: 1, selectedCar })), id);
    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY SOLO', exact: true }).click();
    await page.getByRole('button', { name: 'TAKE IT TO AKINA' }).click();
    await expect(page.getByText('The car model could not be loaded. Check your connection and try again.')).toBeVisible();
    await page.getByRole('button', { name: 'BACK TO HOME' }).click();
    await expect(page.getByRole('button', { name: 'PLAY SOLO', exact: true })).toBeVisible();
  });
}

import { test, expect } from '@playwright/test';

test('renders the unicorn and supports lighting, orbit, and keyboard controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready', 'true', { timeout: 45000 });
  await expect(page.locator('#loading')).toBeHidden();
  await page.screenshot({ path: '/tmp/opencode/unicorn-desktop.png' });
  const before = await page.locator('canvas').screenshot();
  await page.getByRole('button', { name: 'Moonlight' }).click();
  await expect(page.getByRole('button', { name: 'Moonlight' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Dawn', exact: true })).toHaveAttribute('aria-pressed', 'false');
  const after = await page.locator('canvas').screenshot();
  expect(after.equals(before)).toBe(false);
  await page.getByRole('button', { name: 'Auto orbit' }).click();
  await expect(page.getByRole('button', { name: 'Auto orbit' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect(page.getByRole('button', { name: 'Auto orbit' })).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#scene').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('+');
  await page.screenshot({ path: '/tmp/opencode/unicorn-moonlight.png' });
  expect(errors).toEqual([]);
});

test('fits mobile and renders with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready', 'true', { timeout: 45000 });
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Dawn', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Gallop', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Gallop', exact: true }).click();
  await expect(page.locator('#motion-status')).toHaveText('Galloping');
  await page.getByRole('button', { name: 'Stand', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/opencode/unicorn-mobile.png' });
});

test('gallops, flies, resets the airborne camera, and lands using buttons and shortcuts', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text());
  });
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready', 'true', { timeout: 45000 });
  const standing = await page.locator('canvas').screenshot();
  await page.getByRole('button', { name: 'Gallop', exact: true }).click();
  await expect(page.locator('#motion-status')).toHaveText('Galloping');
  const galloping = await page.locator('canvas').screenshot();
  expect(galloping.equals(standing)).toBe(false);
  await page.screenshot({ path: '/tmp/opencode/unicorn-galloping.png' });
  await page.getByRole('button', { name: 'Take off', exact: true }).click();
  await expect(page.locator('#motion-status')).toHaveText('Taking off');
  await expect(page.getByRole('button', { name: 'Gallop', exact: true })).toBeDisabled();
  await expect(page.locator('#motion-status')).toHaveText('Flying', { timeout: 30000 });
  await page.getByRole('button', { name: 'Reset view' }).click();
  await page.screenshot({ path: '/tmp/opencode/unicorn-flying.png' });
  await page.keyboard.press('f');
  await expect(page.locator('#motion-status')).toHaveText('Landing');
  await expect(page.locator('#motion-status')).toHaveText('Standing', { timeout: 30000 });
  await expect(page.getByRole('button', { name: 'Take off', exact: true })).toBeEnabled();
  await page.keyboard.press('g');
  await expect(page.locator('#motion-status')).toHaveText('Galloping');
  await page.keyboard.press('s');
  await expect(page.locator('#motion-status')).toHaveText('Standing');
  expect(errors).toEqual([]);
});

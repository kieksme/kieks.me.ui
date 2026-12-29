import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve } from 'node:path';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Locator, type Page } from 'playwright';
import { storyPath } from './story-path.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const prefix = (process.env.CATALOG_BASE || '/').replace(/\/$/, '');
const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname);
    if (prefix && !pathname.startsWith(`${prefix}/`)) throw new Error('outside base');
    let path = resolve(root, `.${pathname.slice(prefix.length)}`);
    if (path !== root.slice(0, -1) && !path.startsWith(root)) throw new Error('outside root');
    if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
    response.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end();
  }
});

let browser: Browser;
let page: Page;
let errors: string[];

before(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
});
after(async () => {
  await browser?.close();
  await new Promise((done) => server.close(done));
});
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1000, height: 800 }, reducedMotion: 'no-preference' });
  errors = [];
  page.on('pageerror', ({ message }) => errors.push(message));
});
afterEach(async () => {
  await page.close();
  assert.deepEqual(errors, []);
});

async function open(kind: string, variant = 'hell') {
  const { port } = server.address() as AddressInfo;
  const response = await page.goto(`http://127.0.0.1:${port}${prefix}/stories/${storyPath(kind)}/${variant}/`);
  assert.equal(response?.status(), 200);
}
const button = (name: string) => page.getByRole('button', { name, exact: true });
const isFocused = (locator: Locator) => locator.evaluate((element) => element === document.activeElement);
const middleOf = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** Transitions and finite animations are over; endless ones would never settle. */
const settled = () => page.waitForFunction(() => document.getAnimations().every(({ playState }) => playState !== 'running'));

test('theme wipe changes the theme and cleans up', async () => {
  await open('theme-toggle-variants', 'wischen');
  const html = page.locator('html');
  await button('Dunkel').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await page.waitForFunction(() => document.getAnimations().some(({ effect }) => (effect as KeyframeEffect).pseudoElement === '::view-transition-new(root)'));
  // Named elements (Astrobook names its main area) would be painted outside the wipe.
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('body, body *')]
    .map((element) => getComputedStyle(element).viewTransitionName).filter((name) => name !== 'none')), []);
  await page.waitForFunction(() => !('uiThemeWipe' in document.documentElement.dataset));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('Hell').click();
  assert.equal(await html.getAttribute('data-theme'), 'light');
  assert.equal(await html.getAttribute('data-ui-theme-wipe'), null);
});

test('text decode keeps layout and accessible name, then restores plain text', async () => {
  await open('text-decode');
  const text = 'Gute Ideen. Gemeinsam bauen.';
  const heading = page.getByRole('heading', { name: text, exact: true });
  await settled();
  await page.waitForFunction(() => !document.querySelector('[data-decoding]'));
  assert.equal(await heading.locator('span *').count(), 0);
  const size = await heading.boundingBox();
  await heading.locator('[data-ui-text-decode]').hover();
  await page.waitForSelector('.ui-text-decode-char');
  assert.equal(await heading.count(), 1, 'name stays while decoding');
  assert.deepEqual(await heading.boundingBox(), size);
  await page.waitForFunction(() => !document.querySelector('[data-decoding]'));
  assert.equal(await heading.locator('[data-ui-text-decode]').textContent(), text);
});

test('odometer rolls to new values and grows by one place', async () => {
  await open('odometer');
  const odometer = page.locator('#participants');
  const digits = () => odometer.locator('.ui-odometer-digit').evaluateAll((all) => all.map((digit) => (digit as HTMLElement).style.getPropertyValue('--digit')).join(''));
  await page.waitForFunction(() => document.querySelector<HTMLElement>('#participants .ui-odometer-digit')!.style.getPropertyValue('--digit') === '9');
  assert.equal(await digits(), '987');
  await button('25 mehr').click();
  assert.equal(await odometer.locator('.ui-visually-hidden').textContent(), '1.012');
  assert.equal(await digits(), '1012');
  await settled();
});

test('avatars fan out by hover and keyboard without moving the page', async () => {
  await open('avatar-group');
  const last = page.getByRole('img', { name: 'Eli Demo' }).first();
  const toggle = button('Team S');
  const closed = await middleOf(last);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  await toggle.focus();
  await page.keyboard.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await settled();
  assert.ok((await middleOf(last)).x > closed.x + 40);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await page.keyboard.press('Enter');
  await settled();
  await toggle.hover();
  await settled();
  assert.ok((await middleOf(last)).x > closed.x + 40);
});

test('sortable list reorders by dragging, by button and cancels with Escape', async () => {
  await open('sortable-list');
  await page.evaluate(() => {
    const orders: string[][] = [];
    Object.assign(window, { orders });
    document.addEventListener('ui:sort-change', (event) => orders.push((event as CustomEvent<{ ids: string[] }>).detail.ids));
  });
  const order = () => page.locator('[data-ui-sortable] li').evaluateAll((all) => all.map((item) => (item as HTMLElement).dataset.id!.at(-1)).join(''));
  const handle = (label: string) => page.locator(`li[data-label="${label}"] .ui-sortable-handle`);
  const drag = async (label: string, target: string) => {
    const from = await middleOf(handle(label));
    const to = await middleOf(handle(target));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y + 8, { steps: 6 });
  };
  await drag('Grundlagen', 'Prompts schreiben');
  assert.equal(await page.locator('li[data-lifted]').count(), 1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await settled();
  assert.equal(await order(), '12345');
  await drag('Grundlagen', 'Prompts schreiben');
  await page.mouse.up();
  await settled();
  assert.equal(await order(), '23145');
  assert.equal(await page.getByRole('status').textContent(), 'Grundlagen: Position 3 von 5');

  const up = button('Lernkontrolle nach oben');
  await up.focus();
  await page.keyboard.press('Enter');
  assert.equal(await order(), '23154');
  assert.equal(await isFocused(up), true);
  assert.equal(await button('Datenschutz nach oben').getAttribute('aria-disabled'), 'true');
  assert.equal(await page.evaluate(() => (window as unknown as { orders: string[][] }).orders.length), 2);
});

test('toasts stack, spread, wait while read and close', async () => {
  await open('toast-stack');
  for (const name of ['Info', 'Erfolg', 'Fehler', 'Info']) await button(name).click();
  const toasts = page.locator('.ui-toast');
  assert.equal(await toasts.count(), 4);
  assert.equal(await page.getByRole('alert').locator('p').textContent(), 'Speichern nicht möglich. Bitte versuche es noch einmal.');
  await settled();
  assert.equal(await toasts.first().isVisible(), false, 'the oldest waits behind the limit');
  const gap = async () => (await toasts.nth(3).boundingBox())!.y - (await toasts.nth(2).boundingBox())!.y;
  const stacked = await gap();
  await toasts.nth(3).hover();
  await settled();
  assert.ok((await gap()) > stacked + 30, 'spreads on hover');
  const close = toasts.nth(3).getByRole('button', { name: 'Schließen' });
  await close.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ui-toast').length === 3);
  assert.equal(await isFocused(toasts.nth(2).getByRole('button')), true, 'focus moves to the next message');
});

test('toasts leave on their own, errors stay', async () => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open('toast-stack');
  await button('Erfolg').click();
  await button('Fehler').click();
  await page.clock.runFor(5000);
  assert.equal(await page.locator('.ui-toast').count(), 2);
  await page.clock.runFor(1500);
  assert.equal(await page.locator('.ui-toast').count(), 1);
  await page.clock.runFor(60_000);
  assert.equal(await page.getByRole('alert').count(), 1);
});

test('swipe actions open by button, mouse and keyboard focus', async () => {
  await open('swipe-actions');
  const row = page.locator('[data-ui-swipe]').first();
  const toggle = button('Aktionen für Grundlagen');
  const expanded = (value: string) => page.waitForFunction(
    (state) => document.querySelector('.ui-swipe-toggle')!.getAttribute('aria-expanded') === state, value);
  await toggle.click();
  await expanded('true');
  await row.getByRole('button', { name: 'Merken' }).click();
  await expanded('false');
  await page.waitForFunction(() => document.querySelector('[data-ui-swipe]')!.scrollLeft === 0);
  const { x, y } = await middleOf(row);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y, { steps: 6 });
  await page.mouse.up();
  await page.waitForFunction(() => {
    const element = document.querySelector<HTMLElement>('[data-ui-swipe]')!;
    return !('dragging' in element.dataset) && Math.abs(element.scrollLeft - (element.scrollWidth - element.clientWidth)) < 2;
  });
  await expanded('true');
  const second = page.locator('[data-ui-swipe]').nth(1);
  await second.getByRole('button', { name: 'Aktionen' }).focus();
  await page.keyboard.press('Tab');
  assert.equal(await isFocused(second.getByRole('button', { name: 'Merken' })), true);
  await page.waitForFunction(() => document.querySelectorAll('[data-ui-swipe]')[1].scrollLeft > 0);
});

test('checkbox draws its mark and stays a native checkbox', async () => {
  await open('checkbox-variants');
  const checkbox = page.getByRole('checkbox', { name: 'Unterlagen gelesen' });
  const offset = () => page.locator('#draw-open + svg path').evaluate((path) => parseFloat(getComputedStyle(path).strokeDashoffset));
  assert.equal(await offset(), 1);
  await checkbox.focus();
  await page.keyboard.press('Space');
  assert.equal(await checkbox.isChecked(), true);
  await settled();
  assert.equal(await offset(), 0);
  assert.equal(await page.getByRole('checkbox', { name: 'Noch nicht verfügbar' }).isDisabled(), true);
  await page.emulateMedia({ forcedColors: 'active' });
  assert.equal(await checkbox.evaluate((element) => getComputedStyle(element).appearance), 'auto');
});

test('deleting collapses the gap smoothly, moves the focus and can be cancelled', async () => {
  await open('deletable-item');
  await page.evaluate(() => {
    const deleted: string[] = [];
    Object.assign(window, { deleted });
    document.addEventListener('ui:deleted', (event) => deleted.push((event as CustomEvent<{ id: string }>).detail.id));
    document.addEventListener('ui:delete', (event) => { if ((event as CustomEvent<{ id: string }>).detail.id === 'saved-3') event.preventDefault(); });
  });
  const items = page.locator('[data-ui-deletable]');
  const top = (await items.nth(1).boundingBox())!.y;
  // Largest upward step of the following entry between two frames, relative to the total distance.
  const largestStep = page.evaluate(() => new Promise<number>((done) => {
    const next = document.querySelector('#saved-3')!;
    let last = next.getBoundingClientRect().top;
    const start = last;
    let largest = 0;
    const measure = () => {
      const now = next.getBoundingClientRect().top;
      largest = Math.max(largest, last - now);
      last = now;
      if (document.querySelector('#saved-2')) requestAnimationFrame(measure); else done(largest / (start - now));
    };
    requestAnimationFrame(measure);
  }));
  await button('Datenschutz löschen').focus();
  await page.keyboard.press('Enter');
  assert.ok((await largestStep) < 0.6, 'the gap closes gradually');
  assert.equal(await items.count(), 3);
  assert.ok(Math.abs((await items.nth(1).boundingBox())!.y - top) < 1);
  assert.equal(await isFocused(button('Prompts schreiben löschen')), true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#saved-3').evaluate((item) => (item as HTMLElement).inert), false);
  await page.locator('#saved-3').dispatchEvent('ui:collapse');
  await page.waitForFunction(() => !document.querySelector('#saved-3'));
  assert.deepEqual(await page.evaluate(() => (window as unknown as { deleted: string[] }).deleted), ['saved-2', 'saved-3']);
});

test('carousel moves by button, keyboard, click and drag, with only the front slide reachable', async () => {
  await open('depth-carousel');
  const carousel = page.getByRole('group', { name: 'Kursmodule' });
  const position = async (expected: string) => {
    assert.equal(await carousel.getByRole('status').textContent(), expected);
    assert.equal(await page.locator('.ui-depth-track > :not([inert])').count(), 1);
    await settled();
  };
  await position('1 von 5');
  await button('Weiter').click();
  await position('2 von 5');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await position('5 von 5');
  const track = page.locator('.ui-depth-track');
  const { x, y } = await middleOf(track);
  await page.mouse.click(x + 220, y);
  await position('1 von 5');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 150, y, { steps: 6 });
  await page.mouse.up();
  await position('2 von 5');
});

test('all animated components stand still with reduced motion and fit a phone', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 800 });
  for (const kind of ['text-decode', 'odometer', 'avatar-group', 'swipe-actions', 'deletable-item', 'depth-carousel', 'sortable-list', 'toast-stack', 'checkbox-variants']) {
    for (const variant of ['hell', 'dunkel']) {
      await open(kind, variant);
      for (const control of await page.locator('.motion-stage button:visible, .motion-stage input:visible').all()) {
        if (await control.isEnabled()) { await control.click({ force: true }); break; }
      }
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0, `${kind} ${variant} moves`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${kind} ${variant} overflows`);
    }
  }
});

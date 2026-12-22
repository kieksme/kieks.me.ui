import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import tokens from '@kieksme/kieksme-tokens' with { type: 'json' };
import { chromium, type Browser, type Page } from 'playwright';
import sharp from 'sharp';
import { renderActionMail } from '../src/index.ts';

const { brand, light, dark } = tokens;
const { html } = renderActionMail({
  subject: 'Betreff',
  preheader: 'Kurzfassung',
  heading: 'Überschrift',
  paragraphs: ['Absatz'],
  action: { label: 'Öffnen', url: 'https://portal.example.invalid/access#token' },
});
let browser: Browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
});
after(() => browser.close());

async function open(colorScheme: 'light' | 'dark'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, colorScheme });
  await page.setContent(html);
  return page;
}

/** What is really painted: right-hand edge of the page, the navy band and the content area. */
async function paintedAreas(page: Page) {
  const { data, info } = await sharp(await page.screenshot())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const middle = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box, selector);
    return Math.round(box.y + box.height / 2);
  };
  const at = (x: number, y: number) => {
    const start = (y * info.width + x) * info.channels;
    return '#' + data.subarray(start, start + 3).toString('hex');
  };
  return {
    page: at(780, 300),
    band: at(680, await middle('div.mail-band')),
    surface: at(680, await middle('div.mail-surface')),
  };
}

test('light and dark mode paint the token colours', async () => {
  for (const [scheme, mode] of [
    ['light', light],
    ['dark', dark],
  ] as const)
    assert.deepEqual(await paintedAreas(await open(scheme)), {
      page: mode['page-bg'],
      band: brand['pop-navy'],
      surface: mode.surface,
    });
});

test('in Outlook for Mac dark mode only the button has a background, everything else shows the reading pane', async () => {
  const page = await open('dark');
  const pane = '#1e1e1e';
  // Reproduces a real screenshot: our rule for the page wrapper does not match there, and any background turns grey.
  const recoloured = await page.evaluate((colour) => {
    document.documentElement.style.backgroundColor = colour;
    for (const element of document.querySelectorAll('[role]')) element.removeAttribute('role');
    return [...document.querySelectorAll<HTMLElement>('body, body *')]
      .filter((element) => {
        const { backgroundColor, backgroundImage } = getComputedStyle(element);
        return backgroundColor !== 'rgba(0, 0, 0, 0)' || backgroundImage !== 'none';
      })
      .map((element) => {
        element.style.setProperty('background', '#4e515a', 'important');
        return Boolean(element.closest('.mail-button'));
      });
  }, pane);
  assert.ok(recoloured.length > 0);
  assert.ok(recoloured.every(Boolean), 'a background outside the button would turn grey');
  assert.deepEqual(await paintedAreas(page), { page: pane, band: pane, surface: pane });
});

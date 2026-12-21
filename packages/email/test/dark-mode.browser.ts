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

test('dark areas survive Outlook for Mac, which turns every background colour grey', async () => {
  const page = await open('dark');
  // Reproduces a real screenshot: attributes such as role are dropped, background colours end up at one lightness.
  await page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>('body, body *')) {
      element.removeAttribute('role');
      if (getComputedStyle(element).backgroundColor !== 'rgba(0, 0, 0, 0)')
        element.style.setProperty('background-color', '#4e515a', 'important');
    }
  });
  assert.deepEqual(await paintedAreas(page), {
    page: dark['page-bg'],
    band: brand['pop-navy'],
    surface: dark.surface,
  });
});

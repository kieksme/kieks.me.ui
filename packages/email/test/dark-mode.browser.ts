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

async function open(colorScheme: 'light' | 'dark', source = html): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, colorScheme });
  await page.setContent(source);
  return page;
}

const color = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => getComputedStyle(element).color);
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`;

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

test('the button is filled in light and dark mode', async () => {
  for (const scheme of ['light', 'dark'] as const) {
    const page = await open(scheme);
    const { data } = await sharp(await page.locator('.mail-button a').screenshot())
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.equal('#' + data.subarray(0, 3).toString('hex'), brand['pop-aqua'].toLowerCase(), scheme);
    assert.equal(await color(page, '.mail-button a'), rgb(brand['pop-navy']), scheme);
  }
});

test('Outlook for Mac dark mode shows its own reading pane and an outlined button', async () => {
  // Outlook for Mac drops @supports blocks and gradients and turns any background colour into the same grey.
  const start = html.indexOf('@supports');
  const end = html.indexOf('</style>', start);
  assert.ok(start > 0 && end > start);
  const page = await open('dark', html.slice(0, start) + html.slice(end));
  const pane = '#1e1e1e';
  const coloured = await page.evaluate((colour) => {
    document.documentElement.style.backgroundColor = colour;
    return [...document.querySelectorAll<HTMLElement>('body, body *')].filter((element) => {
      element.style.setProperty('background-image', 'none', 'important');
      return getComputedStyle(element).backgroundColor !== 'rgba(0, 0, 0, 0)';
    }).length;
  }, pane);
  assert.equal(coloured, 0, 'a background colour would turn grey');
  assert.deepEqual(await paintedAreas(page), { page: pane, band: pane, surface: pane });
  assert.equal(await color(page, '.mail-button a'), rgb(brand['pop-aqua']));
});

test('webmail that ignores dark rules for body gets no light frame around the mail', async () => {
  // IONOS webmail moves the body styles to its own padded frame, but only outside of the dark media query.
  const dropped = html.replace(/(?:body, \.mail-page|body), /g, '');
  assert.notEqual(dropped, html);
  const page = await open('dark', dropped);
  const pane = '#222222';
  await page.evaluate((colour) => {
    document.documentElement.style.backgroundColor = colour;
    document.body.style.padding = '24px 40px';
  }, pane);
  const { data } = await sharp(await page.screenshot())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal('#' + data.subarray(0, 3).toString('hex'), pane);
});

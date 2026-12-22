import assert from 'node:assert/strict';
import { test } from 'node:test';
import tokens from '@kieksme/kieksme-tokens' with { type: 'json' };
import { LOGO_CID, QR_CID, renderActionMail, type ActionMailInput } from '../src/index.ts';

const input: ActionMailInput = {
  subject: 'Betreff',
  preheader: 'Kurzfassung',
  heading: 'Überschrift',
  paragraphs: ['Erster Absatz', 'Zweiter Absatz'],
  action: { label: 'Öffnen', url: 'https://portal.example.invalid/access?a=1&b=2#token' },
  notes: ['Hinweis'],
};

test('HTML and text carry the same content', () => {
  const mail = renderActionMail(input);
  assert.equal(mail.subject, 'Betreff');
  for (const text of ['Überschrift', 'Erster Absatz', 'Zweiter Absatz', 'Öffnen', 'Hinweis', 'kieks.me GbR'])
    for (const part of [mail.html, mail.text]) assert.ok(part.includes(text), text);
  assert.ok(mail.html.includes('Kurzfassung'));
  assert.ok(mail.text.includes('https://portal.example.invalid/access?a=1&b=2#token'));
  // Button and fallback link.
  assert.equal(mail.html.split('href="https://portal.example.invalid/access?a=1&amp;b=2#token"').length - 1, 2);
});

test('nothing is left unresolved, with or without notes', () => {
  for (const notes of [['Hinweis'], undefined]) {
    const { html } = renderActionMail({ ...input, notes });
    assert.doesNotMatch(html, /\{\{|\[\[|undefined|var\(--/);
  }
});

test('text is escaped and inserted placeholders are not expanded', () => {
  const { html } = renderActionMail({
    ...input,
    heading: '<img src=x onerror=alert(1)>',
    paragraphs: ['{{ACTION_URL}} & "mehr" $&'],
  });
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('{{ACTION_URL}} &amp; &quot;mehr&quot; $&amp;'));
});

test('unsafe links are rejected without leaking them', () => {
  for (const url of [
    'javascript:alert(1)',
    'http://portal.example.invalid/#secret',
    'https://user:secret@example.invalid/',
    '/access#secret',
  ])
    assert.throws(
      () => renderActionMail({ ...input, action: { label: 'Öffnen', url } }),
      (error: Error) => error instanceof TypeError && !error.message.includes('secret')
    );
  assert.doesNotThrow(() =>
    renderActionMail({ ...input, action: { label: 'Öffnen', url: 'http://localhost:4321/access' } })
  );
});

test('line breaks in the subject are rejected (header injection)', () => {
  assert.throws(() => renderActionMail({ ...input, subject: 'Betreff\r\nBcc: x@example.invalid' }), TypeError);
  assert.throws(() => renderActionMail({ ...input, heading: ' ' }), TypeError);
});

test('the mail loads nothing from the network; the logo is an inline PNG', () => {
  const { html, attachments } = renderActionMail(input);
  assert.deepEqual(
    [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((match) => match[1]),
    [`cid:${LOGO_CID}`]
  );
  assert.doesNotMatch(html, /<link|<script|@import|url\(/i);
  const [logo] = attachments;
  assert.equal(logo.cid, LOGO_CID);
  assert.equal(logo.content.subarray(1, 4).toString(), 'PNG');
  // Gmail clips messages above 102 KB.
  assert.ok(Buffer.byteLength(html) < 50_000);
});

test('the QR code is optional, inline and escaped', () => {
  const plain = renderActionMail(input);
  assert.equal(plain.attachments.length, 1);
  assert.ok(!plain.html.includes(QR_CID));

  const png = plain.attachments[0].content; // any PNG will do
  const mail = renderActionMail({ ...input, qrCode: { png, caption: 'Mit <b>Handy</b> scannen' } });
  assert.equal(mail.html.split(`src="cid:${QR_CID}"`).length - 1, 1);
  assert.ok(mail.html.includes('Mit &lt;b&gt;Handy&lt;/b&gt; scannen'));
  assert.deepEqual(
    mail.attachments.map(({ cid, contentDisposition }) => [cid, contentDisposition]),
    [
      [LOGO_CID, 'inline'],
      [QR_CID, 'inline'],
    ]
  );
  // Text-only readers have the link itself.
  assert.equal(mail.text, plain.text);
  assert.doesNotMatch(mail.html, /\{\{|\[\[|undefined/);
  assert.throws(() => renderActionMail({ ...input, qrCode: { png: Buffer.from('<svg/>'), caption: 'x' } }), TypeError);
});

test('colours reach WCAG AA in both modes', () => {
  const luminance = (hex: string) => {
    const channel = (start: number) => {
      const value = parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const { brand, light, dark } = tokens;
  for (const mode of [light, dark]) {
    for (const text of ['text-primary', 'text-secondary', 'text-link'] as const)
      assert.ok(contrast(mode[text], mode.surface) >= 4.5, text);
    assert.ok(contrast(mode['text-secondary'], mode['page-bg']) >= 4.5);
  }
  assert.ok(contrast(brand['pop-navy'], brand['pop-aqua']) >= 4.5, 'button');
  assert.ok(contrast(brand['pop-fuchsia'], brand['pop-navy']) >= 3, 'large bold wordmark');
});

test('optional links appear in HTML and text, escaped, and only with safe URLs', () => {
  const items = [{ label: 'Für <Chrome>', url: 'https://store.example.invalid/a?b=1&c=2' }];
  const mail = renderActionMail({ ...input, links: { intro: 'Auch als Erweiterung:', items } });
  assert.ok(mail.html.includes('href="https://store.example.invalid/a?b=1&amp;c=2"'));
  assert.ok(mail.html.includes('Für &lt;Chrome&gt;</a>'));
  assert.ok(mail.text.includes('Auch als Erweiterung:\nFür <Chrome>: https://store.example.invalid/a?b=1&c=2'));
  assert.equal(renderActionMail({ ...input, links: { intro: 'x', items: [] } }).html, renderActionMail(input).html);
  const unsafe = { intro: 'x', items: [{ label: 'x', url: 'javascript:alert(1)' }] };
  assert.throws(() => renderActionMail({ ...input, links: unsafe }), /links\.url/);
});

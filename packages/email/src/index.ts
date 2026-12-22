import { actionTemplate, logoBase64, qrTextColor, qrFontFamily } from './compiled.ts';
import { LOGO_CID, QR_CID } from './constants.ts';

export { LOGO_CID, QR_CID };

export interface ActionMailInput {
  subject: string;
  /** Short summary that inboxes show next to the subject. */
  preheader: string;
  heading: string;
  /** Text above the button. Plain text only, HTML is escaped. */
  paragraphs: string[];
  /** The one thing the recipient should do. HTTPS only, plain HTTP is accepted for localhost. */
  action: { label: string; url: string };
  /** Smaller text below the button, such as validity or security notes. */
  notes?: string[];
  /**
   * The action link as a QR code, for opening it on another device. The caller renders the PNG,
   * including its quiet zone. It is attached inline and must be treated like the link itself.
   */
  qrCode?: { png: Buffer; caption: string };
  /** A secondary hint with its own links, such as where to get an app. Rules for `action.url` apply. */
  links?: { intro: string; items: { label: string; url: string }[] };
}

export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
  cid: string;
  contentDisposition: 'inline';
}

/** Matches the message fields of Nodemailer, which adds sender and recipient. */
export interface RenderedMail {
  subject: string;
  html: string;
  text: string;
  /** The logo, followed by the QR code if there is one. */
  attachments: [MailAttachment, ...MailAttachment[]];
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHTML = (value: string) => value.replace(/[&<>"']/g, (character) => entities[character] ?? character);

/** Rejects empty text and control characters (header injection through the subject). */
function plainText(value: string, field: string): string {
  if (typeof value !== 'string' || !value.trim() || /\p{Cc}/u.test(value))
    throw new TypeError(`${field} must be non-empty text without control characters`);
  return value.trim();
}

function safeURL(value: string, field: string): string {
  // Never put the value into the error: action links can carry one-time tokens.
  if (!URL.canParse(value)) throw new TypeError(`${field} must be an absolute URL`);
  const url = new URL(value);
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !local) || url.username || url.password)
    throw new TypeError(`${field} must use HTTPS and contain no credentials`);
  return url.href;
}

const htmlParagraphs = (paragraphs: string[]) =>
  paragraphs.map((text) => `<p style="margin: 0 0 16px;">${escapeHTML(text)}</p>`).join('');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function qrRow(caption: string): string {
  // White frame: scanners need the light margin in dark mode, too.
  return (
    '<tr><td align="left" class="mail-qr" style="padding: 24px 40px 0;">' +
    `<p style="margin: 0 0 12px; font-family: ${qrFontFamily}; font-size: 14px; line-height: 22px; color: ${qrTextColor};">${escapeHTML(caption)}</p>` +
    `<img src="cid:${QR_CID}" width="160" height="160" alt="QR-Code" style="display: block; width: 160px; height: 160px; border: 0; background-color: #ffffff;" />` +
    '</td></tr>'
  );
}

// `color: inherit` keeps the links readable in light and dark mode, like the text around them.
const linkParagraph = ({ intro, items }: NonNullable<ActionMailInput['links']>) =>
  `<p style="margin: 0 0 16px;">${escapeHTML(intro)} ${items
    .map(
      ({ label, url }) =>
        `<a href="${escapeHTML(url)}" style="color: inherit; text-decoration: underline;">${escapeHTML(label)}</a>`
    )
    .join(' · ')}</p>`;

/** Renders a transactional mail with a single call to action. Pure function: it never sends anything. */
export function renderActionMail(input: ActionMailInput): RenderedMail {
  const subject = plainText(input.subject, 'subject');
  const heading = plainText(input.heading, 'heading');
  const label = plainText(input.action.label, 'action.label');
  const url = safeURL(input.action.url, 'action.url');
  const links = input.links?.items.length
    ? {
        intro: plainText(input.links.intro, 'links.intro'),
        items: input.links.items.map((item) => ({
          label: plainText(item.label, 'links.label'),
          url: safeURL(item.url, 'links.url'),
        })),
      }
    : undefined;
  const paragraphs = input.paragraphs.map((text) => plainText(text, 'paragraphs'));
  const notes = (input.notes ?? []).map((text) => plainText(text, 'notes'));
  const qrCode = input.qrCode && { png: input.qrCode.png, caption: plainText(input.qrCode.caption, 'qrCode.caption') };
  if (qrCode && !PNG_SIGNATURE.equals(qrCode.png.subarray(0, 8))) throw new TypeError('qrCode.png must be a PNG image');

  const slots: Record<string, string> = {
    SUBJECT: escapeHTML(subject),
    PREHEADER: escapeHTML(plainText(input.preheader, 'preheader')),
    HEADING: escapeHTML(heading),
    PARAGRAPHS: htmlParagraphs(paragraphs),
    ACTION_URL: escapeHTML(url),
    ACTION_LABEL: escapeHTML(label),
    NOTES: htmlParagraphs(notes) + (links ? linkParagraph(links) : ''),
    QR_CODE: qrCode ? qrRow(qrCode.caption) : '',
  };
  // Single pass: placeholders inside inserted text are never expanded again.
  const html = actionTemplate.replace(/\{\{([A-Z_]+)\}\}/g, (_match, name: string) => {
    const value = slots[name];
    if (value === undefined) throw new Error(`Unknown template placeholder: ${name}`);
    return value;
  });

  const footer = [
    '--',
    'kieks.me GbR · Hardenbergstraße 48 · 04275 Leipzig',
    'Impressum: https://kieks.me/impressum',
    'Datenschutz: https://kieks.me/datenschutz',
  ].join('\n');

  return {
    subject,
    html,
    text:
      [
        heading,
        ...paragraphs,
        `${label}:\n${url}`,
        ...notes,
        ...(links ? [[links.intro, ...links.items.map((item) => `${item.label}: ${item.url}`)].join('\n')] : []),
        footer,
      ].join('\n\n') + '\n',
    attachments: [
      {
        filename: 'kieksme-logo.png',
        content: Buffer.from(logoBase64, 'base64'),
        contentType: 'image/png',
        cid: LOGO_CID,
        contentDisposition: 'inline',
      },
      ...(qrCode
        ? [
            {
              filename: 'qr-code.png',
              content: qrCode.png,
              contentType: 'image/png',
              cid: QR_CID,
              contentDisposition: 'inline' as const,
            },
          ]
        : []),
    ],
  };
}

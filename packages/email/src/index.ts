import { actionTemplate, logoBase64 } from './compiled.ts';
import { LOGO_CID } from './constants.ts';

export { LOGO_CID };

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
  attachments: [MailAttachment];
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHTML = (value: string) => value.replace(/[&<>"']/g, (character) => entities[character] ?? character);

/** Rejects empty text and control characters (header injection through the subject). */
function plainText(value: string, field: string): string {
  if (typeof value !== 'string' || !value.trim() || /\p{Cc}/u.test(value))
    throw new TypeError(`${field} must be non-empty text without control characters`);
  return value.trim();
}

function actionURL(value: string): string {
  // Never put the value into the error: action links can carry one-time tokens.
  if (!URL.canParse(value)) throw new TypeError('action.url must be an absolute URL');
  const url = new URL(value);
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !local) || url.username || url.password)
    throw new TypeError('action.url must use HTTPS and contain no credentials');
  return url.href;
}

const htmlParagraphs = (paragraphs: string[]) =>
  paragraphs.map((text) => `<p style="margin: 0 0 16px;">${escapeHTML(text)}</p>`).join('');

/** Renders a transactional mail with a single call to action. Pure function: it never sends anything. */
export function renderActionMail(input: ActionMailInput): RenderedMail {
  const subject = plainText(input.subject, 'subject');
  const heading = plainText(input.heading, 'heading');
  const label = plainText(input.action.label, 'action.label');
  const url = actionURL(input.action.url);
  const paragraphs = input.paragraphs.map((text) => plainText(text, 'paragraphs'));
  const notes = (input.notes ?? []).map((text) => plainText(text, 'notes'));

  const slots: Record<string, string> = {
    SUBJECT: escapeHTML(subject),
    PREHEADER: escapeHTML(plainText(input.preheader, 'preheader')),
    HEADING: escapeHTML(heading),
    PARAGRAPHS: htmlParagraphs(paragraphs),
    ACTION_URL: escapeHTML(url),
    ACTION_LABEL: escapeHTML(label),
    NOTES: htmlParagraphs(notes),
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
    text: [heading, ...paragraphs, `${label}:\n${url}`, ...notes, footer].join('\n\n') + '\n',
    attachments: [
      {
        filename: 'kieksme-logo.png',
        content: Buffer.from(logoBase64, 'base64'),
        contentType: 'image/png',
        cid: LOGO_CID,
        contentDisposition: 'inline',
      },
    ],
  };
}

// Writes a local preview with synthetic data. Nothing is sent.
import { mkdir, writeFile } from 'node:fs/promises';
import { LOGO_CID, renderActionMail } from '../src/index.ts';

const mail = renderActionMail({
  subject: 'Ihr Zugang zur Budgetübersicht',
  preheader: 'Der Link gilt 15 Minuten und kann einmal verwendet werden.',
  heading: 'Ihr Zugang zur Budgetübersicht',
  paragraphs: [
    'Guten Tag,',
    'über diesen persönlichen Link öffnen Sie Ihre Budgetübersicht. Ein Passwort brauchen Sie nicht.',
  ],
  action: { label: 'Budgetübersicht öffnen', url: 'https://budget.example.invalid/access#synthetic-token' },
  notes: ['Der Link gilt 15 Minuten und kann einmal verwendet werden.'],
});
const directory = new URL('../preview/', import.meta.url);
await mkdir(directory, { recursive: true });
const logo = mail.attachments[0].content.toString('base64');
await writeFile(
  new URL('action.html', directory),
  mail.html.replace(`cid:${LOGO_CID}`, `data:image/png;base64,${logo}`)
);
await writeFile(new URL('action.txt', directory), mail.text);
console.log(`Preview: ${directory.pathname}action.html`);

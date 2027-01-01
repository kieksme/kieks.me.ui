# @kieksme/kieksme-email

E-Mail-Vorlage im kieks.me-Design für Transaktionsmails mit genau einer Aktion, zum Beispiel Zugangslinks oder Bestätigungen. Gestaltet wie das Budgetportal: ruhiger als die Website, Farben ausschließlich aus `@kieksme/kieksme-tokens`.

```ts
import { renderActionMail } from '@kieksme/kieksme-email';

const mail = renderActionMail({
  subject: 'Ihr Zugang',
  preheader: 'Der Link gilt 15 Minuten.',
  heading: 'Ihr Zugang',
  paragraphs: ['Guten Tag,', 'über diesen Link melden Sie sich an.'],
  action: { label: 'Anmelden', url: 'https://portal.example.invalid/access#token' },
  notes: ['Der Link gilt 15 Minuten.'],
  // Optional: derselbe Link als QR-Code (PNG mit weißem Rand, erzeugt die Anwendung selbst).
  qrCode: { png, caption: 'Auf dem Handy öffnen: Code scannen.' },
  // Optional: ein Nebenhinweis mit eigenen Links unter den Notizen (HTTPS wie beim Button).
  links: {
    intro: 'Auch als Browser-Erweiterung:',
    items: [{ label: 'Chrome', url: 'https://example.invalid/chrome' }],
  },
});
// { subject, html, text, attachments } passt direkt in Nodemailer:
await transport.sendMail({ from, to, ...mail });
```

Das Paket versendet nichts. Empfänger, Freigabe und Berechtigungen gehören in die Anwendung.

## Entscheidungen

- **MJML nur beim Build.** `scripts/compile.ts` kompiliert `templates/action.mjml` und bettet das HTML in `dist` ein. Zur Laufzeit gibt es keine Abhängigkeiten. Dafür braucht jede Layoutänderung ein neues Paket-Release.
- **Logo als Inline-Anhang (`cid:`).** Die Mail lädt nichts aus dem Netz nach, also auch kein Tracking. Manche Programme zeigen dafür eine Büroklammer. Der Schriftzug ist Text und bleibt bei blockierten Bildern lesbar.
- **QR-Code als Inline-Anhang (`cid:`).** Das Paket erzeugt ihn nicht, sondern nimmt ein fertiges PNG entgegen. Er enthält den Link samt Token und darf deshalb nie über einen externen QR-Dienst entstehen. SVG und `data:`-URLs zeigen viele Mailprogramme nicht an.
- **Systemschrift als Fallback.** Hanken Grotesk und Source Sans 3 erscheinen nur, wenn sie installiert sind, sonst Arial.
- **Eingaben sind reiner Text.** HTML wird maskiert, Steuerzeichen werden abgelehnt, Links müssen HTTPS sein (HTTP nur für localhost). Fehlermeldungen enthalten den Link nicht, weil er ein Token tragen kann.
- **Dark Mode** über `prefers-color-scheme` und die Outlook-Selektoren `data-ogsc`/`data-ogsb`. Einige Clients färben trotzdem selbst um.
- **Dunkle Flächen nur als Verlauf, ohne Hintergrundfarbe.** Outlook für Mac übernimmt die dunklen Textfarben, färbt danach aber jede Hintergrundfarbe auf dasselbe mittlere Grau um (gemessen an zwei Screenshots). [Verläufe unterstützt es laut Can I email nicht](https://caniemail.com/news/2024-01-29-new-outlook-macos). Deshalb steht die Mail dort direkt auf dem dunklen Lesebereich, während andere Clients wie Apple Mail die dunkle Karte zeigen. Der Button wäre dort dunkelgrün, deshalb ist er in Outlook für Mac nur umrandet, mit Schrift in Aqua. Gefüllt wird er im Dark Mode in einem `@supports`-Block, den Outlook für Mac ebenfalls nicht kennt.
- **Heller Seitenhintergrund nur im Light Mode.** Webmailer wie IONOS übertragen die Hintergrundfarbe von `body` auf ihren eigenen Rahmen um die Mail, die dunkle Regel dafür aber nicht. Ohne die Einschränkung bliebe im Dark Mode ein heller Rand (gemessen an einem Screenshot).

## Entwickeln

Im Repositoryroot `npm ci --ignore-scripts`, dann in `packages/email`:

```sh
npm run lint
npm run typecheck
npm test
npm run test:browser   # Dark Mode in Chromium, inklusive nachgestellter Outlook-Umfärbung
npm run preview   # schreibt preview/action.html und action.txt mit Beispieldaten
npm run build
```

`node scripts/logo.ts` erzeugt das Logo-PNG neu, falls sich das SVG ändert.

Geprüft ist die Darstellung in Chromium (hell, dunkel, 375 px). Das ersetzt keinen Test in echten Mailprogrammen wie Outlook oder Gmail.

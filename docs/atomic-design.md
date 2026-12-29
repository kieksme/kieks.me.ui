# Atomic Design: Ordnung der Komponenten

Die Komponenten sind nach [Atomic Design von Brad Frost](https://atomicdesign.bradfrost.com/chapter-2/) geordnet. Dieselben Stufen gelten im Paket (`packages/astro/src`) und im Katalog (`apps/catalog/src/stories`).

| Stufe | Kriterium in dieser Bibliothek | Allgemeine Komponenten (`components/`) | Website-Komponenten (`website/`) |
| --- | --- | --- | --- |
| Atome (`atoms`) | Ein einzelnes Element, das sich nicht sinnvoll weiter zerlegen lässt | BusyDots, Button, ContrastToggle, Heading, Icon, Lead, Logo, Note, Select, StatusMessage, SuccessMark, Textarea, TextInput, TextLink | Burst, Button, Flames, Halftone, Heading, Lead, Logo, Marker, Note, Sticker, TextLink, ZigzagDivider |
| Moleküle (`molecules`) | Wenige Elemente, die zusammen genau eine Aufgabe erfüllen | Accordion, Card, Checkbox, CopyButton, EmptyState, FormField, MetadataList, PrevNextNavigation, Progress, RadioGroup, RadioOption, ThemeToggle | FaqItem, FeatureCard, ServiceCard, SpeechBubble, StepCard |
| Organismen (`organisms`) | Ein eigenständiger Bereich der Oberfläche mit eigenem Aufbau und beliebigem Inhalt | Dialog | noch keine |
| Templates und Pages | Seitengerüst und Seite mit echten Inhalten | bleiben in Website und Kursportal | bleiben in der Website |

## Grenzfälle

- **Checkbox** und **RadioOption** sind Moleküle, weil sie Eingabefeld und Beschriftung verbinden. **TextInput**, **Textarea** und **Select** sind nur das Feld und werden erst mit **FormField** zum Molekül.
- **Card** ist ein Molekül wie die Karten der Website. Eine Kursübersicht aus mehreren Karten wäre ein Organismus.
- **Note** und **StatusMessage** sind Atome: ein Hinweis- bzw. Statuselement mit Text. Die Website führt ihre Note ebenfalls als Atom.
- **Dialog** ist ein Organismus: Auslöser, Kopfbereich, Schließen-Schaltfläche und freier Inhalt bilden einen eigenen Bereich.

## Regeln

1. Eine Komponente importiert nur Komponenten derselben oder einer niedrigeren Stufe.
2. Der öffentliche Importpfad enthält die Stufe nicht: `@kieksme/kieksme-astro/components/Card`. So bleibt eine spätere Neueinordnung für Website und Kursportal ohne Folgen.
3. Jede öffentliche Komponente steht mit ihrem Pfad unter `exports` in `packages/astro/package.json`. Dateien mit führendem Unterstrich sind intern.
4. Die Story liegt im Ordner derselben Stufe. Astrobook bildet Seitenleiste und Story-Adresse aus dem Ordner, nicht aus `title`.

`packages/astro/test/atomic-design.test.ts` prüft diese Regeln bei jedem `npm test`.

## Neue Komponente anlegen

1. Stufe nach der Tabelle bestimmen und die Datei in `packages/astro/src/components/<Stufe>/` anlegen.
2. Pfad unter `exports` ergänzen.
3. Story in `apps/catalog/src/stories/<Stufe>/` anlegen und die Tabelle oben ergänzen.

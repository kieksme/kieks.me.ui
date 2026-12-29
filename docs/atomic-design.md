# Atomic Design: Ordnung der Komponenten

Die Komponenten sind nach [Atomic Design von Brad Frost](https://atomicdesign.bradfrost.com/chapter-2/) geordnet. Dieselben Stufen gelten im Astro-Paket (`packages/astro/src/components`) und im Katalog (`apps/catalog/src/stories`).

| Stufe | Kriterium in dieser Bibliothek | Beispiele |
| --- | --- | --- |
| Atome (`atoms`) | Ein einzelnes Element | Button, ButtonPop, Heading, HeadingPop, Logo, LogoBrand, TextInput |
| Moleküle (`molecules`) | Wenige Elemente, die zusammen eine Aufgabe erfüllen | Card, CardFeature, CardService, FormField, FaqItem, Progress |
| Organismen (`organisms`) | Ein eigenständiger Bereich der Oberfläche mit eigenem Aufbau und beliebigem Inhalt | Dialog |
| Templates und Pages | Seitengerüst und Seite mit echten Inhalten | Liegen in den jeweiligen Anwendungen |

Verwandte Komponenten teilen sich innerhalb ihrer Stufe einen Ordner, etwa `atoms/buttons`, `atoms/headings` oder `molecules/cards`. Formularelemente liegen in `atoms/forms` (TextInput, Textarea, Select) und `molecules/forms` (Checkbox, RadioGroup, RadioOption, FormField). In diesen Gruppen stehen auch die jeweiligen Live Controls. Einzelne Komponenten liegen direkt in ihrer Stufe.

## Namen: Komponente, KomponenteVariante

Der Name beginnt mit der Komponente, die Variante steht dahinter: `Button`, `ButtonPop`, `ButtonCopy`. So stehen Varianten in Seitenleiste, Dateiliste und Autovervollständigung direkt bei ihrer Komponente. Das gilt für Komponenten und Stories (`ButtonVariants`, `ButtonControls`, `ButtonIcons`).

Eigenständige Komponenten behalten ihren Namen, auch wenn er aus mehreren Wörtern besteht. `TextInput` ist keine Variante, weil es keine Komponente `Input` gibt.

Jede Komponente hat genau einen Importpfad, Aliase gibt es nicht. Mit der Umstellung sind diese Namen entfallen:

| Entfallen | Neu |
| --- | --- |
| BrandLogo | LogoBrand |
| CopyButton | ButtonCopy |
| FeatureCard | CardFeature |
| PopButton | ButtonPop |
| PopHeading | HeadingPop |
| PopLead | LeadPop |
| PopTextLink | TextLinkPop |
| PreviewNote | NotePreview |
| ServiceCard | CardService |
| StepCard | CardStep |

Auch die Pfade unter `website/` sind entfallen. Der Name dort war nicht immer der Name der Datei:

| Entfallen | Neu |
| --- | --- |
| `website/Button` | `components/ButtonPop` |
| `website/Heading` | `components/HeadingPop` |
| `website/Lead` | `components/LeadPop` |
| `website/Logo` | `components/LogoBrand` |
| `website/Note` | `components/NotePreview` |
| `website/TextLink` | `components/TextLinkPop` |
| `website/FeatureCard`, `website/ServiceCard`, `website/StepCard` | `components/CardFeature`, `components/CardService`, `components/CardStep` |
| Alle übrigen, etwa `website/Burst` | Gleicher Name unter `components/`, etwa `components/Burst` |

Achtung: `components/Button`, `Heading`, `Lead`, `Logo`, `Note` und `TextLink` gibt es ebenfalls. Das sind andere Komponenten mit anderen Props.

## Grenzfälle

- **Checkbox** und **RadioOption** sind Moleküle, weil sie Eingabefeld und Beschriftung verbinden. **TextInput**, **Textarea** und **Select** sind nur das Feld und werden erst mit **FormField** zum Molekül.
- **Card** ist ein Molekül wie die Karten der Website. Eine Kursübersicht aus mehreren Karten wäre ein Organismus.
- **Note** und **StatusMessage** sind Atome: ein Hinweis- bzw. Statuselement mit Text. **NotePreview** ist eine Markierung für Vorschauen.
- **Dialog** ist ein Organismus: Auslöser, Kopfbereich, Schließen-Schaltfläche und freier Inhalt bilden einen eigenen Bereich.

## Regeln

1. Eine Komponente importiert nur Komponenten derselben oder einer niedrigeren Stufe.
2. Der öffentliche Importpfad enthält die Stufe nicht: `@kieksme/kieksme-astro/components/Card`. So bleibt eine spätere Neueinordnung für Website und Kursportal ohne Folgen.
3. Jede öffentliche Komponente steht mit ihrem Pfad unter `exports` in `packages/astro/package.json`. Dateien mit führendem Unterstrich sind intern.
4. Die Story liegt im Ordner derselben Stufe und Komponentenfamilie. Astrobook leitet Seitenleiste und Story-Adresse aus dem Dateipfad ab.
5. Varianten heißen `KomponenteVariante`, siehe oben.

`packages/astro/test/atomic-design.test.ts` prüft diese Regeln bei jedem `npm test`.

## Neue Komponente anlegen

1. Name nach der Regel `Komponente` oder `KomponenteVariante` wählen, Stufe nach der Tabelle bestimmen und die Datei unter `packages/astro/src/components/<Stufe>/` anlegen. Bei mehreren verwandten Komponenten einen gemeinsamen Unterordner nutzen.
2. Pfad unter `exports` ergänzen.
3. Story unter `apps/catalog/src/stories/<Stufe>/` in derselben Komponentenfamilie anlegen.

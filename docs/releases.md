# Öffentliche npm-Pakete und Releases

## Vorbereiteter Stand

Öffentliche Paketnamen: **`@kieksme/kieksme-tokens`**, **`@kieksme/kieksme-astro`** und **`@kieksme/kieksme-email`**. Root-Workspace und `@kieksme/catalog` bleiben privat. Die Paketmanifeste enthalten `publishConfig.access: public`; das ist eine Veröffentlichungsvorbereitung, keine bereits erfolgte npm-Publikation.

`@kieksme/kieksme-astro` hängt exakt von derselben Version von `@kieksme/kieksme-tokens` ab. Npm Workspaces verlinkt diese SemVer-Abhängigkeit lokal; Tarballs enthalten kein `workspace:`-Protokoll und benötigen beim Verbraucher keine benachbarten Checkouts. `@kieksme/kieksme-email` nutzt die Tokens nur beim Build.

Die Pakete werden **unabhängig versioniert**. Die Version im Root-`package.json` benennt den Release und bestimmt den Tag. Jeder Release veröffentlicht nur Pakete, deren Version noch nicht auf npm liegt.

Der Token-Export enthält JSON und generiertes CSS. Der Astro-Export enthält kompilierbare `.astro`-Quellen, CSS und unveränderte Logo-SVGs. Der konsumierende Astro-Build kompiliert die Komponenten und verarbeitet die Assets. Es gibt keinen vorgetäuschten frameworkunabhängigen JavaScript-UI-Build.

## Einmalige Einrichtung vor dem ersten Publish

1. Auf npm den Besitz beziehungsweise die Publikationsrechte für den Scope **`@kieksme`** und alle drei konkreten Paketnamen prüfen. Der GitHub-Organisationsname allein gewährt keine npm-Rechte.
2. **Erste Version einmalig von Hand veröffentlichen.** Trusted Publishing kann kein neues Paket anlegen: npm verlangt, dass das Paket [bereits existiert](https://docs.npmjs.com/cli/v11/commands/npm-trust). Daran ist der Lauf vom 25.11.2026 mit `ENEEDAUTH` gescheitert. Der Workflow bricht in diesem Fall jetzt vor dem ersten Publish mit einem Hinweis ab. Eine berechtigte Person mit npm-2FA führt auf einem sauberen, aktuellen `main` aus:

   ```sh
   npm install --global npm@11.19.1
   npm login
   npm ci --ignore-scripts && npm run build && npm test
   rm -rf .release && node .github/scripts/package-release.mjs
   npm publish ./.release/kieksme-kieksme-tokens-*.tgz --access=public
   npm publish ./.release/kieksme-kieksme-astro-*.tgz --access=public
   npm publish ./.release/kieksme-kieksme-email-*.tgz --access=public
   ```

   Diese erste Version hat keine Provenance, weil sie nicht aus GitHub Actions kommt.
3. Danach für **jedes** Paket den Trusted Publisher einrichten. Die Angaben müssen exakt zu `.github/workflows/release.yml` passen, und `--allow-publish` ist nötig, weil neue Konfigurationen sonst nur `npm stage publish` erlauben:

   ```sh
   for name in tokens astro email; do
     npm trust github "@kieksme/kieksme-$name" --repo kieksme/kieks.me.ui --file release.yml --env npm-release --allow-publish
   done
   ```

   npm prüft die Konfiguration erst beim Publish und lässt sie [nach zwei Tagen ohne erfolgreichen Publish verfallen](https://docs.npmjs.com/trusted-publishers). Also erst einrichten, wenn für das jeweilige Paket direkt eine neue Version per Workflow folgt.
4. In GitHub das Environment **`npm-release`** anlegen und geeignete Freigabe-/Branch- bzw. Tag-Regeln setzen. Den ersten Publish bei Bedarf mit manuellem Review schützen. OIDC benötigt `id-token: write`; der Workflow erteilt ansonsten nur `contents: read`.
5. Keine dauerhaft gespeicherten `NPM_TOKEN`-/`NODE_AUTH_TOKEN`-Secrets für diesen Workflow hinzufügen. Beim Check dieser Umgebung waren diese Variablennamen nicht gesetzt. Ein vorhandenes GitHub-Token ersetzt keine npm-Scope- oder Trusted-Publisher-Berechtigung.

Der Workflow fordert npm-Provenance an; dafür muss das GitHub-Quellrepository öffentlich sein. Bei der Vorbereitung wurde `kieksme/kieks.me.ui` als öffentlich verifiziert.

Trusted Publishing setzt einen unterstützten GitHub-hosted Runner und hinreichend aktuelles npm voraus. Der Workflow verwendet Ubuntu, Node 24 und gepinntes npm 11.19.1. OIDC-/npm-Verfügbarkeit und die einmalige Einrichtung müssen bei der ersten echten Ausführung geprüft werden; die lokale Vorbereitung kann das nicht bestätigen.

## Ablauf und Schutzgrenzen

- Ein Tag **`ui-v<Root-Version>`**, zum Beispiel `ui-v0.4.0`, triggert den Release. Astro, E-Mail und Katalog müssen exakt die Token-Version aus demselben Stand verwenden.
- Der Tag-Commit muss auf `origin/main` enthalten sein. Manuelle Workflowläufe müssen auf `main` gestartet werden. Keine stillen Branch-Releases.
- `workflow_dispatch` hat `publish: false` als Standard: es baut, prüft und lädt Tarballs als GitHub-Artefakt hoch, schreibt aber nicht nach npm. Nur ein Release-Tag oder ein bewusst aktivierter manueller Publish fordert die Publikation an.
- Vor Publikation laufen frozen Installation (`npm ci --ignore-scripts`), Katalog-Build, vorhandene Tests, Playwright-Browserprüfungen sowie isolierte Builds echter Tarball-Verbraucher mit Astro 5.18.2 und 7.4.13.
- Die CI führt Paketbau und Verbraucherprüfung auch in jedem Pull Request aus, ohne zu veröffentlichen.
- Vor dem ersten Publish werden alle Pakete gegen die Registry geprüft. Die Reihenfolge ist Tokens → Astro → E-Mail. Ein bereits veröffentlichter identischer Tarball wird anhand `dist.integrity` übersprungen. Existiert dieselbe Version mit anderem Inhalt, bricht der Workflow ab, bevor er etwas veröffentlicht; keine Wiederveröffentlichung oder stilles Überschreiben. Netzwerk-/Authfehler beim Registry-Check werden nicht als fehlendes Paket behandelt.
- Ein Abbruch nach dem Tokens-Publish kann einen teilweise veröffentlichten Release hinterlassen. Derselbe unveränderte Commit kann nach Behebung erneut ausgeführt werden; der identische Token-Tarball wird dann übersprungen. Bei geänderten Quellen die Version des betroffenen Pakets und die Root-Version erhöhen.

## Lokale Vorbereitung ohne Registry-Schreibzugriff

```sh
npm ci --ignore-scripts
npm run build
npm test
RELEASE_DIR=/tmp/kieksme-release node .github/scripts/package-release.mjs
RELEASE_DIR=/tmp/kieksme-release node .github/scripts/consumer-smoke.mjs
```

Der Consumer-Smoke installiert gepackte Tarballs und gepinnte Astro-Versionen in temporären Verzeichnissen, kompiliert eine Seite mit Logo, Heading und Card und prüft gerenderte Inhalte, Logo-Ausgabe sowie gebündeltes CSS. Das ist kein Test jeder Astro-Version innerhalb der deklarierten Peer-Range `>=5 <8` und keine Validierung des kompletten Konsumentenprodukts.

## Lizenz- und Assethinweise

Website-basierte Tokens und Code behalten den mitgelieferten Website-MIT-Hinweis. Die Logo-SVGs stammen aus dem Brand-Repository, dessen GPL-v3-Text und Quellenhinweis im Astro-Paket mitgeliefert werden; sie werden nicht pauschal zu MIT umdeklariert. Das Paket verweist deshalb auf `LICENSES.md`. Marken-/Logonutzungsregeln werden dadurch nicht aufgehoben.

Fontdateien werden derzeit **nicht** vom Astro-Paket verteilt. Der optionale Export `@kieksme/kieksme-astro/fonts.css` lädt Hanken Grotesk und Source Sans 3 aus gepinnten `@fontsource`-Abhängigkeiten, die Fontdateien samt SIL-OFL-Notices mitliefern. Alternativ laden Verbraucher die Schriften selbst. CSS-Schriftfamilien allein stellen keine Fontdateien bereit. Vor einer späteren Asset-/Fontpaketierung Auswahl, Lizenzen und Originaldateien prüfen.

## Verantwortung und Änderungsregeln

Design-Freigabe durch Brand-Verantwortliche, technische Freigabe durch Paket-Maintainer und einen betroffenen Konsumenten. Entfernte Tokens oder geänderte Komponentenverträge sind Breaking Changes. Sichtbare Designänderungen benötigen ebenfalls Änderungsnotizen und visuelle Prüfung. Konsumenten verwenden fixierte geprüfte Versionen und aktualisieren schrittweise; ein Rücksprung erfolgt durch Pinning auf eine frühere freigegebene Version.

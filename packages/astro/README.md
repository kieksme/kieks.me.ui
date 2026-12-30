# @kieksme/kieksme-astro

Astro source-component package for kieks.me, version 0.2.0. It contains 30 general components and 17 website-compatible components. Components are exported as `.astro` sources so the consuming Astro build handles their compilation and bundled SVG assets.

```astro
---
import '@kieksme/kieksme-tokens/css';
import '@kieksme/kieksme-astro/styles.css';
import '@kieksme/kieksme-astro/fonts.css'; // optional self-hosted fonts
import Heading from '@kieksme/kieksme-astro/components/Heading';
import Card from '@kieksme/kieksme-astro/components/Card';
---
<Heading>Gemeinsam weiterdenken.</Heading>
<Card title="Ein gemeinsamer Anfang"><p>Inhalte bleiben im jeweiligen Produkt.</p></Card>
```

`@kieksme/kieksme-tokens` is an exact-version dependency. Consumers supply Astro through the peer dependency. No Tailwind installation is required by these components. Fonts are consumer-controlled: optionally import `@kieksme/kieksme-astro/fonts.css` to self-host Hanken Grotesk and Source Sans 3 through pinned `@fontsource` dependencies, or supply your own licensed font loading. Preserve the upstream OFL notices. Logo SVGs are included unchanged; see LICENSES.md and the original GPL text for their distinct provenance.

The declared Astro peer range is a compatibility target, not evidence that every version has been tested. See the repository release documentation for actual pack/consumer validation results.

General components also include Lead, TextLink, FormField, TextInput, Textarea, Select, Checkbox, RadioGroup, StatusMessage, Progress, Accordion, EmptyState, PrevNextNavigation, MetadataList, ThemeToggle, Dialog, ButtonCopy, Icon, BusyDots and SuccessMark. TextDecode, Odometer, AvatarGroup, SwipeActions, DeletableItem, SortableList, DepthCarousel and ToastStack add animated interaction. Button and Card expose typed variants, sizes/spacing, shadows and native attributes. Content is explicit; example text lives in the catalog rather than production defaults.

The original website components share the `components/<Name>` import namespace, including HeadingPop, ButtonPop, LeadPop, TextLinkPop, NotePreview and LogoBrand. Variants are named `ComponentVariant`. Every component has exactly one import path. The former `website/<Name>` paths and names such as `PopButton` were removed; see [the migration table](https://github.com/kieksme/kieks.me.ui/blob/main/docs/atomic-design.md). NotePreview renders in development and preview environments configured with `PUBLIC_SHOW_NOTES=true`.

The sources are grouped by atomic design level (`atoms`, `molecules`, `organisms`) with shared folders for related components such as buttons, headings and cards. Import paths do not contain the level, so regrouping a component never changes them; see `docs/atomic-design.md` in the repository.

See the repository's `docs/primitive-api.md` and `docs/website-extraction.md` for props, slots, CSS layer integration, asset provenance and migration constraints. Examples in the Astrobook catalog cover light/dark, errors, disabled/hidden states, and Card/Button variants. Authentication, data loading and quiz decisions remain consumer responsibilities.

ThemeToggle supports `variant="selection"` (sun/moon/computer) and `variant="button"` (compact light/dark switch) through one shared controller. Persistence is opt-in. Existing site preferences can use `persist storageKey="theme" defaultMode="system"`. The compact variant supports localized action labels, an `icon` slot and `unstyled` for preserving an existing header's exact classes.

Use `themeAttribute={false}` for a legacy site whose theme CSS is driven exclusively by the `.dark` class; this prevents data-theme selectors from overriding existing site variables.

`RadioOption` is the reusable native radio answer component used by `RadioGroup`. It supports labels, required/disabled/error states and described-by hints. `ContrastToggle` exposes a persistent pressed state and the root `data-contrast` preference; consumers supply their high-contrast color tokens. Both preserve native keyboard behavior and forced-color support.

`ChartMeter` renders a native meter. Supply a label or pair it with equivalent visible text and set `aria-hidden="true"` on the meter. `ChartTimeline` renders ordered columns and an expandable data table. Pass `caption`, `detailsLabel` and the three table `columns` as props. After `customElements.whenDefined('ui-chart-timeline')`, assign the ordered `series` array to the rendered element. Each entry supplies `label`, `total`, `highlighted` and a localized `detail` string. The consumer defines the period and computes the values.

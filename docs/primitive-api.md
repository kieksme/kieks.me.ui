# Primitive API (0.2.0 preparation)

Import components from `@kieksme/kieksme-astro/components/<Name>`. Consumers load tokens and the package styles once. These primitives contain presentation/interaction only; authentication, data loading and business decisions stay in the application.

| Component | Props / slots |
| --- | --- |
| Button | Native button attributes and `href`/`target`/`rel`/`download`; `variant='primary'|'secondary'|'ghost'`, `size='s'|'m'|'l'`, `shadow='ink'|'none'`; default slot takes precedence over `label`. No invented label. Disabled links have no href and leave tab order. |
| Card | Native attributes and `as='article'|'section'|'div'`; `variant='surface'|'muted'|'brand'`, `padding='none'|'s'|'m'|'l'`, `shadow='none'|'ink'|'aqua'`; optional `title`, `text`, `eyebrow`, `titleHref`, `headingLevel=2|3`. Default, header, media and footer slots. No demo defaults; links stay explicit to avoid nested interactive cards. |
| Heading | Native heading attributes, `level=1..6`, `accent=false`; default slot or `text`, with no demo defaults. |
| Note | Native aside attributes, optional `title`/`text`, default slot; no demo defaults. |
| Logo | Numeric `size` for the shared light/dark brand mark. The website-compatible Logo additionally supports original layout, size, animation and variant props under the website export. |
| Lead | `size='l'|'m'`, `tone='primary'|'secondary'|'onColor'`, optional `class`; default slot |
| TextLink | native anchor attributes including required `href`, `arrow=true`, optional `class`; default slot |
| FormField | required `id` (the control ID), required `label`; optional `hint`, `error`, `required`, `class`; default slot contains control. Pass `aria-describedby` with `${id}-hint`/`${id}-error` on the control and `aria-invalid` when error exists. IDs must be unique per page. |
| TextInput | native input attributes; default `type='text'`; optional `class`. No label is invented. |
| Textarea | native textarea attributes, `value?:string`, optional `class`; default slot for initial content if value absent |
| Select | native select attributes, `options?:{value:string,label:string,disabled?:boolean}[]`, `value?:string`, optional `placeholder`, `class`; default slot for optgroups/custom options |
| Checkbox | native input attributes except type, `label:string`, optional `hint`, `error`, `class`; required unique `id`; `mark='native'|'draw'` (`draw` animates the check mark) |
| RadioGroup | required `id`, `name`, `label`, `options:{value:string,label:string,disabled?:boolean}[]`; optional `value`, `required`, `disabled`, `hint`, `error`, `class` |
| StatusMessage | `variant='info'|'success'|'error'`, `message?:string`, optional `role='status'|'alert'|'note'`, `class`; default slot. Default error role is alert; other variants status. |
| Progress | `value:number`, `max=100`, `label:string`, `showValue=true`, optional `id`, `class`; clamps finite value to 0..max |
| Accordion | required `title`, optional `open=false`, `class`; default slot |
| EmptyState | required `title`, optional `description`, `class`; default and `actions` slots |
| Icon | required `name='arrow-down'|'arrow-left'|'arrow-right'|'arrow-up'|'close'|'grip'|'more'|'refresh'|'trash'`, `size=20`, native SVG attributes, `class`. Decorative (`aria-hidden`), so an icon-only button needs its own `aria-label`. Use it instead of text glyphs like `→` or `×`: the brand fonts do not contain the horizontal arrows, so a system font would decide their height. Set the distance to the label with a margin; in the website Button use `slot="icon"`. |
| BusyDots | native span attributes, `class`. Decorative hopping squares while something loads; put the explanation in a `role="status"` text next to it. |
| SuccessMark | `confetti=true`, native span attributes, `class`. Decorative check mark that plays once when it becomes visible. |
| PrevNextNavigation | optional `previous`/`next` `{href,label}`, `label='Seitennavigation'`, `class` |
| MetadataList | `items:{label:string,value:string}[]`, optional `class` |
| ThemeToggle | `label='Farbdarstellung'`, `persist=false`, `storageKey='kieksme-theme'`, optional `class`; `variant=selection` with three icon buttons (sun/light, moon/dark, computer/system), or `variant=button` as a compact light/dark toggle; `defaultMode`, localized `lightLabel`/`darkLabel`, optional icon slot, `unstyled` for existing headers, and `themeAttribute=false` for legacy class-only styling; accessible group label, pressed state, tooltips and 44px targets. Changes root data-theme and .dark; dispatches ui:theme-change. `transition='none'|'wipe'` reveals the new theme with a slanted wipe where view transitions are supported. |
| Dialog | required unique `id`, `title`, optional `triggerLabel='Öffnen'`, `closeLabel='Schließen'`, `class`; default slot inside dialog, trigger slot text only |
| ButtonCopy | required `value`, optional `label='Kopieren'`, `successMessage='Kopiert.'`, `errorMessage='Kopieren nicht möglich.'`, `class` |

## Animated components

All of them rest with `prefers-reduced-motion: reduce`, keep their content without JavaScript and need no animation library.

| Component | Props / slots / events |
| --- | --- |
| TextDecode | required `text`, `duration=900`, `replayOnHover=false`, native span attributes. Decodes when it scrolls into view; layout and accessible name stay the same meanwhile. |
| Odometer | required `value`, `locale='de-DE'`, `format` (`Intl.NumberFormatOptions`), native span attributes. Set `data-value` on the element to roll to a new number. |
| AvatarGroup | required `people:{name,src?}[]` and `label`, `size='s'|'m'|'l'`. Initials replace a missing picture. Fans out on hover, tap or Enter and reserves the open width. |
| SwipeActions | required `actionsLabel`; default slot for the row, `actions` slot for buttons. Swipe, mouse drag, menu button and Tab reach the actions; pressing one closes the row. |
| DeletableItem | required `id` and `deleteLabel`, `as='div'|'li'`; default slot. `ui:delete` can be cancelled with `preventDefault()`, for example to wait for the server; dispatch `ui:collapse` on the entry to continue. `ui:deleted` then fires on the parent. All events carry `detail.id`. |
| SortableList | required `items:{id,label,description?}[]` and `label`; `moveUpLabel`, `moveDownLabel`, `movedMessage` with the placeholders `{label}`, `{position}`, `{count}`. Drag the handle or use the arrow buttons, Escape cancels a drag. `ui:sort-change` carries `detail.ids`; saving the order stays in the application. |
| DepthCarousel | required `label`; `previousLabel`, `nextLabel`, `positionLabel='{position} von {count}'`. Every direct child of the default slot is a slide. No automatic playback. |
| ToastStack | once per page; `label`, `closeLabel`, `duration=6000`, `limit=3`. Send `document.dispatchEvent(new CustomEvent('ui:toast', { detail: { message, variant?: 'info'|'success'|'error', duration? } }))`. Time stops on hover and focus; errors stay until closed unless `detail.duration` is set. Messages are inserted as text. |

Shared primitives use ordinary CSS and website design tokens, without Tailwind or project-specific imports. Native controls keep their normal form behaviour. Consumer-provided text is rendered as text, not raw HTML. Each scripted component supports multiple independent instances and Astro client navigation.

## Website-compatible components

All components use the `@kieksme/kieksme-astro/components/<Name>` namespace. The original website contracts are available as HeadingPop, ButtonPop, LeadPop, TextLinkPop, NotePreview, LogoBrand, Marker, Sticker, Burst, Flames, Halftone, ZigzagDivider, FaqItem, CardFeature, CardService, SpeechBubble and CardStep. Existing `/website/<Name>` imports resolve through compatibility aliases. ButtonPop accepts its icon through the named slot. Project-specific icon lookup belongs in the consumer wrapper.

The package carries precompiled utility fallbacks in low-priority CSS layers. A Tailwind consumer can scan the packaged website source to preserve its original utility cascade. Tailwind 4 consumers declare `kieksme-website-reset, kieksme-website-utilities` before their own theme/base/components/utilities layers. The package itself does not require Tailwind at runtime.

## Card and Button configuration

`Card`: optional title/text/eyebrow (no demo defaults), `titleHref`, `headingLevel=2|3`, `as=article|section|div`, `variant=surface|muted|brand`, `padding=none|s|m|l`, `shadow=none|ink|aqua`, native attributes/class. Named slots media/header/footer plus default body; header slot replaces title/eyebrow presentation. A title link is confined to the heading so footer actions may remain separate; do not add a nested anchor inside that title.

`Button`: native button attributes, optional href/target/rel/download, optional label (default slot wins), `variant=primary|secondary|ghost`, `size=s|m|l`, `shadow=ink|none`. Disabled links remove href and keyboard focus; submit requires explicit `type=submit`. Defaults retain existing primary/medium/ink appearance. While an action runs, set `aria-busy="true"` on the pressed button (also on the website Button): it keeps label and size and shows moving stripes. All motion stops with `prefers-reduced-motion`.

Native `hidden` remains effective for controls, links, buttons, cards and progress. Progress hides its complete wrapper when requested.

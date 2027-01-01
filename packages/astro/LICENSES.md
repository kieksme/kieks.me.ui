# License and asset provenance

Website-derived code and CSS/token values originate from `kieksme/kieks.me`, distributed under the MIT text included as `LICENSE-MIT.txt`. Preserve that notice in copies.

The two unmodified logo SVGs under `src/assets` originate from `kieksme/kieks.me.brand/assets/logos` (also copied into the website). The brand repository is distributed under GNU GPL version 3; its original text is included as `LICENSE-GPL-3.0.txt`. These assets are not relabelled MIT. Package users must review the applicable logo/brand usage rules; no trademark endorsement or permission beyond the upstream terms is implied. Original SVGs remain source-editable in this package and upstream.

The shapes in `src/components/atoms/Icon.astro` follow [Tabler Icons](https://tabler.io/icons), Copyright (c) 2020-2026 Paweł Kuna, MIT License. The same icon set is used on the website.

Font binaries are not embedded or redistributed by this package. The optional `fonts.css` entry loads Hanken Grotesk and Source Sans 3 through pinned `@fontsource` dependencies. Font binaries and SIL OFL 1.1 notices remain in those upstream packages. Consumers may provide their own licensed font loading instead. CSS family declarations alone do not supply the fonts.

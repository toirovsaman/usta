# USTA asset rights audit

Audit date: 2027-01-02
Scope: tracked application files in `usta.tj/` as enumerated in the repository tree; HTML, JavaScript and CSS external asset references.

## Images

| Asset | Where used | Source/license | Status |
|---|---|---|---|
| `photo-1504307651254-35680f356dfd` | `usta-market.js` demo listing image (appears twice) | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue (recognizable people, trademarks, artwork). |
| `photo-1517581177682-a085bb7ffb15` | `usta-market.js` demo listing image (appears twice) | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue. |
| `photo-1504148455328-c376907d081c` | `usta-market.js` demo listing image (appears twice) | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue. |
| `photo-1555041469-a586c61ea9bc` | `usta-market.js` demo listing image (appears twice) | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue. |
| `photo-1498049794561-7780e7231661` | `usta-market.js` demo listing image | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue. |
| `photo-1581092921461-eab62e97a780` | `usta-market.js` demo listing image | Unsplash License | License permits free commercial and non-commercial use. Confirm the depicted content has no third-party rights issue. |

Unsplash license: https://unsplash.com/license
Unsplash terms explain that the image license does not automatically grant rights to trademarks, recognizable people, or artwork depicted in an image: https://unsplash.com/terms

## Fonts

| Family | Files | Delivery | Status |
|---|---|---|---|
| Inter | `usta-market.css`, `usta-redesign.css`, `usta-reference-redesign.css`, `usta-visual-v2.css` | CSS font-family declaration only; no remote font stylesheet or bundled font files found in the audited application files. Browser falls back to system fonts unless Inter is installed locally. | No font file is redistributed by this app. If Inter is bundled in a future release, include the SIL Open Font License 1.1 notice. |

Inter upstream license: https://github.com/rsms/inter (SIL Open Font License 1.1).

## Other external dependencies

- Supabase JS v2 loaded from jsDelivr CDN.
- Supabase project API endpoint in `config.js`.
- WhatsApp, Telegram, Instagram and Google Maps URLs are outbound user-navigation links, not embedded image/font assets.
- Inline SVG icons and the four category SVG files are repository assets; no external font/icon CDN was found in the audited app CSS/HTML.

## Limitations / remaining checks

- The six Unsplash images are licensed under the general Unsplash License, but this source-code audit did not inspect every photograph at full resolution or establish model/property/trademark releases for depicted subjects.
- User-uploaded listing images are user content; USTA needs enforceable uploader terms and a takedown/report process. This audit cannot prove uploader ownership.
- No local font binaries or font license notices were found in the app tree inspected. The app uses Inter as a preferred family but does not load it from a remote font host.

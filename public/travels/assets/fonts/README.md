# Travels fonts (self-hosted)

| File | Family | Source | Licence |
|---|---|---|---|
| `NunitoSans-var.woff2` | Nunito Sans (variable, wght 400–1000, opsz 6–12) | `google/fonts` `ofl/nunitosans/NunitoSans[YTLC,opsz,wdth,wght].ttf` | SIL OFL 1.1, `OFL-NunitoSans.txt` |
| `NotoNaskhArabic-var.woff2` | Noto Naskh Arabic (variable, wght 400–700) | `google/fonts` `ofl/notonaskharabic/NotoNaskhArabic[wght].ttf` | SIL OFL 1.1, `OFL-NotoNaskhArabic.txt` |

Built with fontTools: Nunito Sans instanced at wdth 100 and YTLC 500 (opsz and wght kept),
then both subset to the ranges declared in `css/tokens.css` (`unicode-range`) with all
OpenType layout features kept (Arabic joining, marks and ligatures intact) and saved as WOFF2.
Nunito Sans figures are tabular lining by default (every digit is 600 units wide).

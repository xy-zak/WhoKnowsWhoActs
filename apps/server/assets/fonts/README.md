# Print fonts

The printables (the key sheet and the takedown cards, `src/gdpr/print.ts`) are set in **Allo**, the app's font (`apps/client/src/ui/fonts/AlloVariable.woff2`, SIL Open Font License 1.1, see `OFL.txt`; it names no reserved font name).

PDFKit embeds only a variable font's default outlines, so these are two static instances of it, at the app's resting roundness, cut to the Latin characters the printables use, with every compound glyph drawn as a simple one (fontkit, PDFKit's font engine, cannot subset Allo's compound glyphs):

| File | `wght` | `ROND` | `opsz` |
| --- | --- | --- | --- |
| `Allo-Regular.ttf` | 400 | 30 | 12 |
| `Allo-SemiBold.ttf` | 600 | 30 | 12 |

To make them again, from the repository root, in a virtual environment with `pip install fonttools brotli`:

```bash
python3 apps/server/assets/fonts/make_print_fonts.py
```

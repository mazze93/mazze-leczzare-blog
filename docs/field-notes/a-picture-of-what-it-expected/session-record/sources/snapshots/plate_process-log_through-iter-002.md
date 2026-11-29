# Build log — "The Measure Taken" (original plate, after Blake)

**Conditions:** unmonitored. Mazze asked me to make an original piece and see whether I hold my own work to the standard I held Gemini's to. This log is written as I go. Every render is kept (`iterations/iter-NNN-*`), including the broken ones; the map rebuild overwrote its snapshots, and that lost the "before" evidence.

**Renderers:** resvg is primary, because it supports the SVG filters this piece uses. cairosvg is a cross-check: it ignores filters, which makes it a stand-in for weaker rasterisers. Chromium is checked at the end through the blog build.

**Concept:** a sun disc in a storm of scrolling clouds lowers a pair of dividers to the earth. Their points land on a ring drawn in the ground, at the one place the ring is broken and mended with gold. A small figure kneels at the break to look. Beneath it is an original couplet:

> The hand that swears it drew the ring
> Must stoop to see the broken thing.

The figure is the risk. Hand-built SVG figures are where this usually goes wrong, so it gets judged hardest.

## iter 001 — paper, plate mark, sky
- **Expected:** a warm sheet, a debossed plate mark, and an indigo → ochre sky with a colour-print mottle.
- **Observed (resvg):** the mottle read as grey stains: large, uniform blotches that dirtied the ochre band.
- **Observed (cairosvg):** the whole sky sat under a **55% black sheet**. cairosvg ignores filters, so the mottle rect fell back to its default black fill. I would never have seen this with one renderer.
- **Fix:** gave the mottle rect `fill="none"` (feTurbulence generates its own pixels, so the filter still paints). Raised the noise frequency and lowered the opacity to 0.35.

## iter 002
- **Observed:** with filters, the texture is finer and reads as grain, not stain. Without filters, the fallback is a clean wash. Accepted. The grain is still a little grey in the ochre band, but the clouds and ground will cover most of it, so I'll re-judge in the composite.

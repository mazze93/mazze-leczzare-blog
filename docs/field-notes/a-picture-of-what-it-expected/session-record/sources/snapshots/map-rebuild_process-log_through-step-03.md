# Build log

Renderer: cairosvg 2.x at 1000×1000. Georgia is not installed here; it falls back to DejaVu Serif, which is wider. So text widths in these renders are pessimistic.

## Step 00 — frame
- **Added:** parchment, four nested rules (20/27/34/40), edge labels.
- **Expected:** a clean frame, with labels mirrored in the margin.
- **Observed:** as expected. The labels are now symmetric: all four sit 10px from the edge, outside the frame. In the source, WEST was outside and EAST sat inside the border band.
- **New finding:** the 0.4 and 0.5 hairlines render as pale grey even at full size. At phone width (~380px, a 0.38× scale) they drop below a device pixel. Hairlines can carry texture but not structure.
- **Kept:** the words NADIR / MERIDIAN as written. Whether NADIR belongs at the top is a question for the author, not a bug for me to fix.

## Step 01 — nimbus, rays, nodes
- **Added:** eight rings about (500, 420), eight rays, eight nodes. Everything is clipped to the inner rule via `#art`.
- **Expected:** the source's r=390 ring would cross the frame (420 − 390 = 30 < 40). I predicted this from the numbers and rendered to check.
- **Observed:** confirmed. The clipped ring merged with the dotted frame rule into a single ambiguous dotted band.
- **Fix:** pulled the outer four radii to 370/356/344/326 and moved the cardinal nodes onto r=344. The re-render shows four distinct rings with clear air above them.
- **Note:** the clip prevents overflow, but it can't make overflow look intentional. A ring cut flat by the frame still reads as a mistake. The real fix was choosing radii that fit.
- **Open:** the downward ray runs to the bottom of the frame. It will cross the ground and the scale, so it gets resolved in the ground step.

## Step 02 — ochre contours
- **Added:** the upper boundary, five lower contours, and two side ridges. Numerals are deferred to a label layer.
- **Fix before render:** replaced the `Q…T…T` boundary with two explicit, mirrored cubics. The `T` command reflects the previous control point, which put the last control at (960, 470) and bent the end of the line into a hook.
- **Observed (render 1):** the boundary is clean. But each ridge closed with `Z`, which drew a straight chord and left a visible beak at the lower outer corner.
- **Fix:** closed each ridge with a cubic whose handles continue the neighbouring tangents.
- **Observed (zoomed crop, render 2):** the beak was gone, and the crop exposed a second defect I hadn't predicted: a 9–13° kink where the two ridge segments meet. The handles on either side of each join weren't collinear.
- **Fix:** realigned the handles. Render 3 is smooth.
- **Note:** the kink was invisible at full size and obvious at 3×. Inspecting at one zoom level would have missed it.
- **Open:** the boundary's crest (y=170) runs 10px under the heavy r=260 ring (y=160). That near-tangency is ambiguous. Deciding after the wings, which may cover it.

## Step 03 — wings
- **Added:** the source wing strokes, unchanged, scaled 0.876 about the wing root (500, 450). The factor comes from the numbers: (450 − 60)/(450 − 5) pulls the worst tip, (60, 5), down to y = 60.
- **Observed:** every tip is now inside the frame. Two new problems appeared that only exist once the wings sit on the other layers:
  1. The upper diagonal rays run almost parallel to the wing primaries, so each wing looked like it had an extra stray quill.
  2. The wings didn't cover the boundary crest. The near-tangent with the r=260 ring stayed visible at top centre.
- **Fix:** stopped the upper diagonals at the r=260 nodes, and raised the crest to y=125, midway between the r=260 and r=326 rings.
- **Re-render:** the upper sky reads as wings, rings, and one ochre arc. No doubled lines.
- **Note:** both problems came from interactions between layers. Neither layer is wrong on its own, so checking layers in isolation can't find these. Only the composite shows them.

// src/scripts/cathedral/plate.ts — selection on the estate plate (sheet A-201).
// A track is a button: selecting it isolates its edges and shows its card in
// the panel; selecting it again (or the empty plate, or Escape) clears it.
export function initPlate(root: HTMLElement): void {
  const svg = root.querySelector<SVGSVGElement>("#cx-plate");
  const panel = root.querySelector<HTMLElement>("#cx-plate-panel");
  if (!svg || !panel) return;
  const nodes = [...svg.querySelectorAll<SVGGElement>(".cx-node")];
  const edges = [...svg.querySelectorAll<SVGGElement>(".cx-edge")];
  const cards = [...panel.querySelectorAll<HTMLElement>("[data-card]")];

  const touches = (id: string, other: string) =>
    edges.some((e) => (e.dataset.a === id && e.dataset.b === other) || (e.dataset.b === id && e.dataset.a === other));

  function pick(id: string | null): void {
    svg!.classList.toggle("has-pick", !!id);
    for (const n of nodes) {
      const own = n.dataset.id === id;
      n.classList.toggle("is-picked", own);
      n.classList.toggle("is-dim", !!id && !own && !touches(id, n.dataset.id ?? ""));
      n.setAttribute("aria-pressed", String(own));
    }
    for (const e of edges) {
      const on = !!id && (e.dataset.a === id || e.dataset.b === id);
      e.classList.toggle("is-lit", on);
      e.classList.toggle("is-dim", !!id && !on);
    }
    for (const c of cards) c.hidden = c.dataset.card !== (id ?? "");
  }

  // On a narrow screen the plate scrolls sideways: start it centred on the mater.
  const scroller = svg.parentElement;
  if (scroller && scroller.scrollWidth > scroller.clientWidth) {
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  }

  const toggle = (g: SVGGElement) => pick(g.classList.contains("is-picked") ? null : g.dataset.id ?? null);
  svg.addEventListener("click", (e) => {
    const g = (e.target as Element).closest<SVGGElement>(".cx-node");
    if (g) toggle(g);
    else pick(null);
  });
  svg.addEventListener("keydown", (e) => {
    const g = (e.target as Element).closest<SVGGElement>(".cx-node");
    if (g && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      toggle(g);
    } else if (e.key === "Escape") pick(null);
  });
}

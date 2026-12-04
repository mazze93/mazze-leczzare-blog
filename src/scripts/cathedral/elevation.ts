// src/scripts/cathedral/elevation.ts — the elevation's tooltip, brick card and scrubber (sheet A-101).
//
// Reads each brick's change from its data-* attributes (Elevation.astro).
// The scrubber shows the building as it stood on any date; "Lay the bricks
// again" replays it week by week. Under prefers-reduced-motion the replay steps
// a week at a time with no tweening, and the load-time stagger is off in CSS.
import { extLink, h, reducedMotion } from "./dom";

const DAY = 864e5;
const dayOf = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoOf = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);

/** Fill the brick card with one brick's change. textContent only. */
function showBrick(card: HTMLElement, r: SVGRectElement): void {
  const d = r.dataset;
  const dl = h("dl");
  for (const [k, v] of [
    ["Laid", d.day ?? ""],
    ["Kind", d.kind ?? ""],
    ["Ref", d.ref ?? ""],
    ["Course", d.course ?? ""],
  ]) dl.append(h("dt", {}, k), h("dd", {}, v));
  const label = h("p", { class: "cx-label" }, `${d.repo} · ${d.role}`);
  label.style.color = "var(--c)";
  card.style.setProperty("--c", getComputedStyle(r).getPropertyValue("--c"));
  card.replaceChildren(
    label,
    h("p", { class: "cx-panel__ttl" }, d.title ?? ""),
    dl,
    h("p", {}, extLink(d.url ?? "#", d.unit === "commit" ? "Open the commit →" : "Open the pull request →")),
  );
}

export function initElevation(root: HTMLElement): void {
  const svg = root.querySelector<SVGSVGElement>("#cx-elev-svg");
  const card = root.querySelector<HTMLElement>("#cx-brick-card");
  const tip = document.querySelector<HTMLElement>("#cx-tip");
  const controls = root.querySelector<HTMLElement>("#cx-controls");
  const scrub = root.querySelector<HTMLInputElement>("#cx-scrub");
  const out = root.querySelector<HTMLOutputElement>("#cx-scrub-out");
  const play = root.querySelector<HTMLButtonElement>("#cx-play");
  const finish = root.querySelector<HTMLButtonElement>("#cx-finish");
  if (!svg || !card || !tip || !controls || !scrub || !out || !play || !finish) return;

  const bricks = [...svg.querySelectorAll<SVGRectElement>(".cx-brick")].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
  if (!bricks.length) return;
  const byIndex = new Map(bricks.map((r) => [r.dataset.i, r]));
  let selected: SVGRectElement | null = null;

  /* ── selection ── */
  const select = (r: SVGRectElement | undefined) => {
    if (!r) return;
    selected?.classList.remove("is-picked");
    selected = r;
    r.classList.add("is-picked");
    showBrick(card, r);
  };
  card.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-select-brick]");
    if (btn) select(byIndex.get(btn.dataset.selectBrick));
  });
  svg.addEventListener("click", (e) => {
    const r = (e.target as Element).closest<SVGRectElement>(".cx-brick");
    if (r) select(r);
  });

  /* ── tooltip (pointer only; the card and the ledger serve keyboard users) ── */
  svg.addEventListener("pointermove", (e) => {
    const r = (e.target as Element).closest<SVGRectElement>(".cx-brick");
    if (!r) {
      tip.hidden = true;
      return;
    }
    tip.replaceChildren(h("b", {}, `${r.dataset.repo} ${r.dataset.ref} · ${r.dataset.date}`), r.dataset.title ?? "");
    tip.hidden = false;
    tip.style.left = `${Math.min(e.clientX + 14, innerWidth - 316)}px`;
    tip.style.top = `${e.clientY + 16}px`;
  });
  svg.addEventListener("pointerleave", () => {
    tip.hidden = true;
  });

  /* ── scrubber and replay ── */
  const d0 = dayOf(bricks[0].dataset.date ?? "");
  const d1 = Math.max(dayOf(bricks.at(-1)!.dataset.date ?? ""), d0 + 1);
  const span = d1 - d0;
  scrub.max = String(span);
  scrub.value = String(span);

  const showUpTo = (n: number) => {
    scrub.value = String(n);
    const cutoff = isoOf(d0 + n);
    let laid = 0;
    for (const r of bricks) {
      const on = (r.dataset.date ?? "") <= cutoff;
      r.classList.toggle("is-ghost", !on);
      if (on) laid++;
    }
    out.textContent = `${cutoff} · ${laid} laid`;
  };

  let timer = 0;
  let frame = 0;
  const stop = () => {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    timer = 0;
    frame = 0;
    play.textContent = "Lay the bricks again";
  };
  play.addEventListener("click", () => {
    if (timer || frame) {
      stop();
      return;
    }
    play.textContent = "Pause";
    let n = Number(scrub.value) >= span ? 0 : Number(scrub.value);
    showUpTo(n);
    if (reducedMotion()) {
      timer = window.setInterval(() => {
        n = Math.min(span, n + 7);
        showUpTo(n);
        if (n >= span) stop();
      }, 450);
      return;
    }
    const t0 = performance.now();
    const from = n;
    const dur = 9000 * (1 - from / span) + 1;
    const step = (t: number) => {
      const f = Math.min(1, (t - t0) / dur);
      showUpTo(Math.round(from + f * (span - from)));
      if (f < 1) frame = requestAnimationFrame(step);
      else stop();
    };
    frame = requestAnimationFrame(step);
  });
  scrub.addEventListener("input", () => {
    stop();
    showUpTo(Number(scrub.value));
  });
  finish.addEventListener("click", () => {
    stop();
    showUpTo(span);
  });
  document.addEventListener("astro:before-swap", stop, { once: true });
  controls.hidden = false;
}

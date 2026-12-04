// src/scripts/cathedral/rail.ts — marks the sheet in view on the sheet rail (aria-current).
export function initRail(root: HTMLElement): void {
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".cx-rail a[data-sheet]")];
  if (!links.length || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        for (const a of links) {
          if (a.dataset.sheet === e.target.id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-35% 0px -60% 0px" },
  );
  for (const a of links) {
    const sheet = root.querySelector(`#${a.dataset.sheet}`);
    if (sheet) io.observe(sheet);
  }
  // disconnect when the page is swapped out, so observers never pile up across navigations
  document.addEventListener("astro:before-swap", () => io.disconnect(), { once: true });
}

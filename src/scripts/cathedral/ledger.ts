// src/scripts/cathedral/ledger.ts — filters for the brick schedule (sheet L-501).
// The table is server-rendered; this only toggles `hidden` on rows and reveals
// the filter bar, which stays hidden without JavaScript because it would do nothing.
export function initLedger(root: HTMLElement): void {
  const bar = root.querySelector<HTMLElement>("#cx-filters");
  const rows = [...root.querySelectorAll<HTMLTableRowElement>(".cx-ledger tbody tr")];
  const count = root.querySelector<HTMLElement>("#cx-ledger-count");
  const search = root.querySelector<HTMLInputElement>("#cx-brick-search");
  if (!bar || !rows.length || !count || !search) return;

  const chosen = { repo: new Set<string>(), kind: new Set<string>() };
  let query = "";

  const apply = () => {
    let shown = 0;
    for (const r of rows) {
      const ok =
        (!chosen.repo.size || chosen.repo.has(r.dataset.repo ?? "")) &&
        (!chosen.kind.size || chosen.kind.has(r.dataset.kind ?? "")) &&
        (!query || (r.dataset.title ?? "").includes(query));
      r.hidden = !ok;
      if (ok) shown++;
    }
    count.textContent = `${shown} of ${rows.length} bricks`;
  };

  for (const chip of bar.querySelectorAll<HTMLButtonElement>(".cx-chip")) {
    chip.addEventListener("click", () => {
      const set = chosen[chip.dataset.filter as "repo" | "kind"];
      const v = chip.dataset.value ?? "";
      if (set.has(v)) set.delete(v);
      else set.add(v);
      chip.setAttribute("aria-pressed", String(set.has(v)));
      apply();
    });
  }
  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    apply();
  });
  bar.hidden = false;
}

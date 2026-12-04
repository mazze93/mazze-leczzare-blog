// src/scripts/cathedral/index.ts — entry point for /cathedral/'s client behaviour.
// Called on every astro:page-load; does nothing on other pages. Each module owns
// one surface and returns early when its markup is missing.
import { initElevation } from "./elevation";
import { initPlate } from "./plate";
import { initLedger } from "./ledger";
import { initRail } from "./rail";

export function initCathedral(): void {
  const root = document.querySelector<HTMLElement>("main.cx");
  if (!root || root.dataset.wired) return;
  root.dataset.wired = "1";
  initElevation(root);
  initPlate(root);
  initLedger(root);
  initRail(root);
}

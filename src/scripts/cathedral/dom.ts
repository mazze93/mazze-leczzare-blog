// src/scripts/cathedral/dom.ts — tiny DOM helpers for the Cathedral's client scripts.
// Every string goes in through textContent; nothing here writes markup.

/** Create an element with attributes and children (strings become text nodes). */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...kids: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}

/** An external link that opens in a new tab. */
export const extLink = (href: string, text: string): HTMLAnchorElement =>
  h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);

export const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

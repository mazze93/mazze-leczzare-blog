import { SITE_AUTHOR } from "../consts";
import type { NodeRecord } from "./nodes";

const MAX = 300;

/**
 * Meta description for a project page: the project's thesis when one is
 * written, otherwise the titles of the pieces it holds. Nothing invented —
 * a page that lists three essays says which three.
 */
export function projectDescription(node: Pick<NodeRecord, "title" | "pieces">, thesis?: string): string {
  if (thesis) return clip(thesis);
  const titles = node.pieces.map((p) => p.title).join("; ");
  return clip(`${node.title}, a project by ${SITE_AUTHOR}. Pieces: ${titles}.`);
}

/** Cut at a sentence end if one fits, else at a word, never mid-word. */
function clip(text: string): string {
  if (text.length <= MAX) return text;
  const cut = text.slice(0, MAX - 1);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  if (sentence > 80) return cut.slice(0, sentence + 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

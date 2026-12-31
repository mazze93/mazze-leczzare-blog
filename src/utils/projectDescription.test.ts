import { describe, expect, it } from "vitest";
import { projectDescription } from "./projectDescription";

const node = (...titles: string[]) => ({
  title: "Stele",
  pieces: titles.map((title, i) => ({ id: String(i), title, type: "blog" as const, pubDate: "2026-01-01" })),
});

describe("projectDescription", () => {
  it("names the pieces when there is no thesis", () => {
    expect(projectDescription(node("One", "Two"))).toBe("Stele, a project by Mazze LeCzzare. Pieces: One; Two.");
  });
  it("prefers the thesis and cuts it at a sentence", () => {
    const first = `${"a".repeat(100)}.`;
    expect(projectDescription(node("One"), `${first} ${"b".repeat(300)}.`)).toBe(first);
  });
  it("never exceeds 300 characters or splits a word", () => {
    const out = projectDescription(node(...Array(60).fill("Something")));
    expect(out.length).toBeLessThanOrEqual(300);
    expect(out).toMatch(/Something;…$|Something…$/);
  });
});

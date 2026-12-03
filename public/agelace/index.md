# agelace — a workshop for a story world

> Local-first. One folder. No account. Free and private. Built in public.

**Canonical HTML:** https://mazzeleczzare.com/agelace/  
**Install guide:** https://mazzeleczzare.com/agelace/guide/  
**Sandbox (same build):** https://agelace-demo.pages.dev/  
**Source:** https://github.com/mazze93/agelace  
**Releases:** https://github.com/mazze93/agelace/releases  
**llms.txt:** https://mazzeleczzare.com/agelace/llms.txt

## What it is

agelace is a workshop for a story world that runs on your own computer. You write pages set like a book, lay plots on boards, see a living map of what names what (the Pattern), and cut your own type in the Forge. Everything saves into a plain `world/` folder you can copy to a USB stick and call a backup.

Every story element carries one of three marks: **Canon** (◆), **Proposed** (◇), or **Question** (⸮).

## Four rooms

1. **Pages** — Typesetter’s editor: drop caps, small caps, marginal notes. Type `[[` to name another part of the world; naming something unwritten creates it as a Question. Autosaves to plain files.
2. **Boards** — Endless canvas of entry cards, labelled threads, pen ink (stylus pressure counts), Excalidraw, maps, Mermaid timelines. Two windows on the same board merge character by character.
3. **The Pattern** — Graph of seals (pages) and strands (names in text, board threads, shared boards). Borders show Canon / Proposed / Question.
4. **The Forge** — Type case of every face you own; pair three and preview a page of your world; draw an alphabet and cast a real `.otf` into `world/fonts/`.

## Try it

The sandbox at https://agelace-demo.pages.dev/ is the real app in a browser tab. A service worker plays the server against a world that lives in the browser. Nothing you make is sent anywhere; work stays until you press Start over. The Forge really casts fonts.

Checked by `e2e/sandbox/demo.mjs` (16 checks, including that no request leaves the page origin). Commit [8923019](https://github.com/mazze93/agelace/commit/8923019).

## Install (summary)

You need Docker Desktop and nothing else — no accounts, no terminal, no subscriptions.

1. Install Docker Desktop; wait for “Engine running”.
2. Download the `agelace-*.zip` from [Releases](https://github.com/mazze93/agelace/releases) (not “Source code”).
3. Unzip somewhere lasting (e.g. Documents).
4. Double-click `start-agelace.cmd` (Windows) or `start-agelace.command` (Mac). First start fetches the signed image.
5. Browser opens at http://localhost:8080. Your world is the `world/` folder inside the unzipped directory.

Full illustrated steps: [guide/index.md](guide/index.md).

The container image is amd64 + arm64, non-root, read-only, no shell; SBOM and provenance attached, cosign keyless. Commit [2993cb4](https://github.com/mazze93/agelace/commit/2993cb4).

## Status of this beta

- ◆ Tested on macOS, on a real Windows PC, and on amd64 under emulation.
- ⸮ Podman on real hardware still open.
- ◇ Phase 6 (tutorial modules) proposed.
- ◇ **Packaging:** core stays free (or one-time); paid SKUs are world templates that restyle the UI and seed boards/fonts/IP lines. Decision record: [agelace `docs/product/PACKAGING.md`](https://github.com/mazze93/agelace/blob/main/docs/product/PACKAGING.md).

## Build-in-public ledger (high signals)

| Was | Now | What |
| --- | --- | --- |
| 13 | 0 | Dependabot alerts, closed with Theatre of Dependencies |
| 469 MB | 287 MB | Container image, distroless |
| root | 10001 | Non-root user; every capability dropped |
| 27 | 51 | Browser checks in CI |

The HTML landing lists the full commit ledger. Claims on that page cite commits; open questions are marked as such.

## On Mazze’s site

- Filed under [Writing → Instruments](https://mazzeleczzare.com/writing/) and [Work](https://mazzeleczzare.com/work/).
- Part of https://mazzeleczzare.com/ (the spine).

## Licence and patents

This page and the HTML landing are © Mazze LeCzzare; all rights reserved
(except third-party SIL OFL fonts shipped with the landing). Copyright
licenses elsewhere on the spine (MIT for site code, CC BY 4.0 for essays)
**do not grant patent rights**. See https://mazzeleczzare.com/PATENTS.md.
The agelace application’s copyright terms follow its own repository when a
LICENSE file is present; patents remain reserved unless that LICENSE
expressly grants them.

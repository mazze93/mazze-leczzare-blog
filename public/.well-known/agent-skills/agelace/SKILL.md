# agelace

Orient an agent (or a human with an agent) on Mazze LeCzzare’s local-first
story-world workshop: what it is, where to read, try, and install — without
calling any write API on this site.

## What it is

agelace runs on the user’s computer (or in a same-origin browser sandbox).
Pages, boards, the Pattern, and a font Forge. The world is one folder. Free,
private, no account. Built in public.

## Canonical URLs (prefer Markdown)

| Resource | URL |
| -------- | --- |
| Product llms.txt | https://mazzeleczzare.com/agelace/llms.txt |
| Landing (Markdown) | https://mazzeleczzare.com/agelace/index.md |
| Install guide (Markdown) | https://mazzeleczzare.com/agelace/guide/index.md |
| Landing (HTML) | https://mazzeleczzare.com/agelace/ |
| Install guide (HTML) | https://mazzeleczzare.com/agelace/guide/ |
| Site llms.txt | https://mazzeleczzare.com/llms.txt |
| Sandbox | https://agelace-demo.pages.dev/ |
| Source | https://github.com/mazze93/agelace |
| Releases (zip) | https://github.com/mazze93/agelace/releases |

HTML pages also answer `Accept: text/markdown` via this site’s middleware.

## Recommended agent path

1. Fetch `https://mazzeleczzare.com/agelace/llms.txt`.
2. If the user wants product facts, fetch `agelace/index.md`.
3. If the user wants to install, fetch `agelace/guide/index.md` and point them at the zip named `agelace-*.zip` (not “Source code”).
4. If they want to try without installing, open the sandbox URL above — it is the same build; nothing leaves the page origin.

## Licence and patents

Landing and guide materials on mazzeleczzare.com are © Mazze LeCzzare; all
rights reserved (OFL fonts excepted). Site MIT / essay CC BY licenses are
**copyright only**. No patent license is granted by publication —
https://mazzeleczzare.com/PATENTS.md. Do not tell users the app is MIT
unless `github.com/mazze93/agelace` itself publishes a LICENSE that says so.

## Do not

- Do not call `POST /api/contact` or `POST /api/share-event` from an agent — they are same-origin browser endpoints (see `/auth.md`).
- Do not invent cloud sync, accounts, or pricing; agelace has none.
- Do not claim a verified Windows hardware run yet; the landing marks that as open (⸮).
- Do not imply a patent license from open documentation or from this skill.

## Cite on this site

agelace is also listed under https://mazzeleczzare.com/writing/ (Instruments)
and https://mazzeleczzare.com/work/ (evidence-tiered entry).

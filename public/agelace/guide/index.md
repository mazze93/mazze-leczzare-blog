# Install agelace, step by step

> About fifteen minutes, mostly downloads. One free program (Docker Desktop), a zip, and a double-click. No commands to type.

**Canonical HTML:** https://mazzeleczzare.com/agelace/guide/  
**Product landing:** https://mazzeleczzare.com/agelace/  
**Landing (Markdown):** https://mazzeleczzare.com/agelace/index.md  
**Releases:** https://github.com/mazze93/agelace/releases  
**llms.txt:** https://mazzeleczzare.com/agelace/llms.txt

## You need

- Windows 10/11 or a Mac
- About 3 GB free space
- Internet for the first start only

## Steps (Windows-first; Mac notes inline)

1. **Get Docker Desktop** — https://www.docker.com/products/docker-desktop/ — download for your computer.
2. **Install it** — keep default ticks. Say yes to restart / WSL update if asked. You can skip signing in to Docker; agelace does not need a Docker account.
3. **Wait for “Engine running”** — bottom left of the Docker Desktop window. Then you may close the window; Docker keeps running.
4. **Download agelace** — from [Releases](https://github.com/mazze93/agelace/releases), under Assets, the file starting with `agelace-` and ending in `.zip` (not “Source code”). A few KB; the app downloads in step 7.
5. **Unzip** into Documents (or anywhere lasting). Windows: right-click → Extract All. Mac: double-click. You get a folder like `agelace-0.2.0-beta.1`.
6. **Double-click the launcher** — Windows: `start-agelace.cmd`. Mac: `start-agelace.command`. First time: Windows may show “Windows protected your PC” → More info → Run anyway; Mac may need right-click → Open → Open.
7. **Let it fetch once** — a console says `Fetching agelace…`. First start takes a minute or two. When ready, the browser opens and the console closes.
8. **Your world opens** — at http://localhost:8080 if the browser did not open itself. Bookmark it; it only works on this computer. Name something, choose what it is, press Inscribe.
9. **Your world is a folder** — everything autosaves into `world/` inside the agelace folder. Backup = copy that folder. Trash is `world/.trash`. Drop fonts into `world/fonts`.
10. **Stopping** — double-click `stop-agelace` (`.cmd` / `.command`). To update: unzip a new release over the folder, keep `world/`, start again.

## On a Mac

Same steps; choose Apple chip or Intel Docker Desktop to match the Mac. Use `.command` launchers. First open of a launcher may need right-click → Open twice.

## If something goes wrong

| Symptom | What to do |
| ------- | ---------- |
| “Docker isn't running” | Open Docker Desktop; wait for Engine running; start again. |
| Virtualization turned off | BIOS setting; ask Mazze — once only. |
| Black window error | Docker Desktop → Containers → agelace → Logs; send Mazze a photo. |
| Can't write to world folder | Move the whole agelace folder into Documents. |
| Browser can't connect | Wait ten seconds, refresh; or start again. |
| Port 8080 in use | Ask Mazze; one-line change. |

## Beta note

It works and is tested, but has not met many computers yet. Confusing or broken behaviour is worth telling Mazze — that is the most useful beta signal.

## Licence and patents

© Mazze LeCzzare; all rights reserved except third-party OFL fonts.
No patent license is granted by this guide or the product landing —
https://mazzeleczzare.com/PATENTS.md.

# DNT Tegn som skill (forsøk)

DNT Tegn i sandkassen til claude.ai, uten MCP-server, så det kan brukes fra mobil og nettleser. Forsøk fra 9. desember 2026: virker lokalt, ikke testet i claude.ai ennå.

- `dnt-tegn/SKILL.md`: instruksjonene til Claude.
- `dnt-tegn/scripts/tegn.py`: `sjekk` (Playwright, Chromium, nett) og `kjor` (kjører steg med `DNTTegn.batch`, lagrer `.dnt.json`, PDF, plan-PNG og ved ønske IFC og DXF).
- Pakken: `python build.py` og så `python tools/lag_skill.py` gir `tests/ut/dnt-tegn.zip` med `index.html`, three.js, polygon-clipping og `api.md` i tillegg. Siden trenger da ikke nett, bare Chromium.

## Test i claude.ai

1. Innstillinger → Capabilities: kodekjøring og filoppretting må være på.
2. Innstillinger → Capabilities → Skills: last opp `dnt-tegn.zip`.
3. Ny samtale (gjerne på mobilen): «Kjør sjekk-skriptet i dnt-tegn-skillen og vis hele rapporten.»
4. Står det «DNT Tegn virker her»: «Tegn en bu på 6 x 4 m utvendig med saltak 30 grader, dør mot sør og ett vindu mot vest, og gi meg PDF.»
5. Feiler det: rapporten viser hvilke domener som er stengt. Chromium lastes ned fra `cdn.playwright.dev` og `playwright.download.prss.microsoft.com` (eller `playwright.azureedge.net`), playwright fra `pypi.org` og `files.pythonhosted.org`.

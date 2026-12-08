# DNT Tegn MCP-server

Lar Claude (Claude Desktop eller Claude Code) tegne i DNT Tegn, på samme måte som SketchUp-MCP-en styrer SketchUp.

Serveren kjører lokalt på hver PC og trenger ingen egen hosting. Første gang Claude bruker et verktøy, åpnes DNT Tegn (https://dntoslo.github.io/tegne/) i et eget Edge-vindu. Claude tegner gjennom programmets egne kommandoer, og du ser alt i vinduet og kan fortsette for hånd, angre med Ctrl+Z, lagre og skrive ut som vanlig.

## Installere (én gang per PC)

Krever [uv](https://docs.astral.sh/uv/) (det samme som SketchUp-MCP-en bruker) og Microsoft Edge.

```powershell
uv tool install "git+https://github.com/dntoslo/tegne#subdirectory=mcp"
```

Det gir `dnt-tegn-mcp.exe` i `%USERPROFILE%\.local\bin`. Oppdatere senere: `uv tool upgrade dnt-tegn-mcp`.

## Koble til Claude Desktop

Legg til under `mcpServers` i `%APPDATA%\Claude\claude_desktop_config.json` (ved siden av `sketchup`), og start Claude Desktop på nytt:

```json
"dnt-tegn": {
  "command": "C:\\Users\\<brukernavn>\\.local\\bin\\dnt-tegn-mcp.exe",
  "args": []
}
```

Claude Code: `claude mcp add dnt-tegn -- dnt-tegn-mcp`

## Verktøy

| Verktøy | Gjør |
|---|---|
| `dnt_tegn_hjelp` | Bruksanvisning for Claude: koordinater, veggtyper, alle kommandoer |
| `dnt_tegn_oversikt` | Etasjer, antall elementer, rom med areal |
| `dnt_tegn_modell` | Hele modellen eller ett utvalg (vegger, åpninger …) som JSON |
| `dnt_tegn_kjor` | Én kommando, f.eks. `addWall` |
| `dnt_tegn_flere` | Flere kommandoer som ett angresteg |
| `dnt_tegn_angre` | Angre eller gjør om |
| `dnt_tegn_etasje` | Bytt etasje |
| `dnt_tegn_skjermbilde` | Plan, fundament, dekker, tak, ark, 3D eller fasade |
| `dnt_tegn_apne` / `dnt_tegn_lagre` | `.dnt.json`, eller `eksempel` / `ny` |
| `dnt_tegn_eksporter` | PDF, IFC, DXF eller plan-DXF |
| `dnt_tegn_js` | JavaScript i siden, for det kommandoene ikke dekker |

Relative filstier lagres i `Dokumenter\DNT Tegn`.

## Innstillinger (miljøvariabler, valgfritt)

- `DNT_TEGN_URL`: en annen adresse, eller sti til en lokal `index.html` (utvikling).
- `DNT_TEGN_MAPPE`: mappe for relative filstier, f.eks. en OneDrive-mappe.
- `DNT_TEGN_KANAL`: `msedge` (standard), `chrome` eller `chromium`.

Edge-vinduet har sin egen profil (`%LOCALAPPDATA%\dnt-tegn-mcp\profil`), så utkastet der er adskilt fra DNT Tegn i din vanlige nettleser. Lagre til fil for å flytte tegninger mellom dem.

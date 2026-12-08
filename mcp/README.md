# DNT Tegn MCP-server

Lar Claude (Claude Desktop eller Claude Code) tegne i DNT Tegn, på samme måte som SketchUp-MCP-en styrer SketchUp.

Serveren kjører lokalt på hver PC og trenger ingen egen hosting. Første gang Claude bruker et verktøy, åpnes DNT Tegn (https://dntoslo.github.io/tegne/) i et eget Edge-vindu. Claude tegner gjennom programmets egne kommandoer, og du ser alt i vinduet og kan fortsette for hånd, angre med Ctrl+Z, lagre og skrive ut som vanlig.

## Installere (én gang per PC)

Enklest: i DNT Tegn, velg **Fil → Koble Claude til DNT Tegn** og følg veiledningen. Den gir denne kommandoen, som limes inn i PowerShell:

```powershell
irm https://raw.githubusercontent.com/dntoslo/tegne/main/mcp/installer.ps1 | iex
```

Skriptet ([installer.ps1](installer.ps1)) følger samme mønster som installasjonen av SketchUp MCP:

1. Ber deg lukke Claude-appen (ellers kan appen skrive over oppsettet når den avsluttes).
2. Installerer MCP-serveren med [uv](https://docs.astral.sh/uv/) og Python 3.12 (spør før uv installeres hvis det mangler, og prøver på nytt med Windows sine sertifikater på bedriftsnett).
3. Legger `dnt-tegn` inn i alle oppsettfilene til Claude-appen som finnes, og i Claude Code i terminalen hvis det er installert. Andre MCP-servere blir stående, og hver fil får en sikkerhetskopi (`claude_desktop_config.json.backup-ÅÅÅÅMMDD-TTMMSS`).

Kjør samme kommando igjen for å oppdatere. Start Claude-appen igjen etterpå.

Claude-appen har brukt ulike steder for oppsettfila. Nyere versjoner (også Code-fanen) leser `%LOCALAPPDATA%\Claude-Data\claude_<id>\claude_desktop_config.json`, eldre `%APPDATA%\Claude\` og Microsoft Store-varianten `%LOCALAPPDATA%\Packages\Claude_<id>\LocalCache\Roaming\Claude\`. Skriptet skriver til alle som finnes.

### For hånd

```powershell
uv tool install "git+https://github.com/dntoslo/tegne#subdirectory=mcp"
```

Det gir `dnt-tegn-mcp.exe` i `%USERPROFILE%\.local\bin`. Lukk Claude-appen, legg den til under `mcpServers` i oppsettfila (se stedene over, ved siden av `sketchup`), og start appen igjen:

```json
"dnt-tegn": {
  "command": "C:\\Users\\<brukernavn>\\.local\\bin\\dnt-tegn-mcp.exe",
  "args": []
}
```

Claude Code: `claude mcp add --scope user dnt-tegn -- dnt-tegn-mcp`

## Verktøy

| Verktøy | Gjør |
|---|---|
| `dnt_tegn_hjelp` | Bruksanvisning for Claude: koordinater, veggtyper, alle kommandoer |
| `dnt_tegn_oversikt` | Etasjer, antall elementer, rom med areal |
| `dnt_tegn_modell` | Hele modellen eller ett utvalg (vegger, åpninger …) som JSON |
| `dnt_tegn_vegg` | Én vegg eller en kjede av vegger (lukket ring snus til mot klokka) |
| `dnt_tegn_apning` | Dør eller vindu |
| `dnt_tegn_tak` | Tak, også fløyer (mønelinje) og valm |
| `dnt_tegn_fundament` | Ringmur, stripemur, såle eller peler |
| `dnt_tegn_dekke` | Bjelkelag eller betong |
| `dnt_tegn_rom` | Nummer, navn og funksjon på et rom |
| `dnt_tegn_kjor` | Én kommando, f.eks. `moveWall` (kommandoen er en enum) |
| `dnt_tegn_flere` | Flere kommandoer som ett angresteg. `"$n"` i et argument er resultatet fra steg n (fra 1) |
| `dnt_tegn_angre` | Angre eller gjør om |
| `dnt_tegn_etasje` | Bytt etasje |
| `dnt_tegn_skjermbilde` | Plan, fundament, dekker, tak, ark, 3D eller fasade |
| `dnt_tegn_apne` / `dnt_tegn_lagre` | `.dnt.json`, eller `eksempel` / `ny` |
| `dnt_tegn_eksporter` | PDF, IFC, DXF eller plan-DXF |
| `dnt_tegn_js` | JavaScript i siden, for det kommandoene ikke dekker |

Relative filstier lagres i `Dokumenter\DNT Tegn`.

Versjon 0.2.2 (8. desember 2026, kveld) har kommandoen `editShape` (hjørner og kanter på et dekke). Versjon 0.2.1 lagrer utkastet med en gang etter hver endring og lukker nettleseren pent når Claude lukker serveren, så det siste som ble tegnet, er med neste gang. Uten vindu (`DNT_TEGN_SKJULT=1`) har siden fast størrelse, `DNT_TEGN_VINDU` (standard `1400x900`). Fra versjon 0.2.0 (8. desember 2026) har verktøyene typede skjemaer med standardverdier og fortegn, feil som sier hva som er gyldig, og advarsler om ukjente argumenter. Den faste regelen er at yttervegger tegnes mot klokka (dører følger tegneretningen). Instruksjonene til Claude står i `INSTRUKSJONER` i `server.py`, og hele hjelpen i `dnt_tegn_mcp/api.md`. `testplan.md` er en testplan for en ny Claude-økt uten forkunnskaper.

## Innstillinger (miljøvariabler, valgfritt)

- `DNT_TEGN_URL`: en annen adresse, eller sti til en lokal `index.html` (utvikling).
- `DNT_TEGN_MAPPE`: mappe for relative filstier, f.eks. en OneDrive-mappe.
- `DNT_TEGN_KANAL`: `msedge` (standard), `chrome` eller `chromium`.

Edge-vinduet har sin egen profil (`%LOCALAPPDATA%\dnt-tegn-mcp\profil`), så utkastet der er adskilt fra DNT Tegn i din vanlige nettleser. Lagre til fil for å flytte tegninger mellom dem.

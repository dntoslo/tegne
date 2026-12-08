# Kobler Claude til DNT Tegn: installerer MCP-serveren og legger den inn i Claude-appen.
# Kjøres i PowerShell med:
#   irm https://raw.githubusercontent.com/dntoslo/tegne/main/mcp/installer.ps1 | iex
# Kan kjøres på nytt for å oppdatere. Andre MCP-servere i oppsettet (for eksempel sketchup) blir stående.
# Krever ikke administrator. Lager en sikkerhetskopi av hver oppsettfil før den endres.
# Bygd etter samme mønster som installasjonen av SketchUp MCP (installer-sketchup-mcp.ps1):
# lukker Claude-appen først, låst Python-versjon, nytt forsøk med Windows sine sertifikater, og oppsettet flettes med Python.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$kilde = if ($env:DNT_TEGN_KILDE) { $env:DNT_TEGN_KILDE } else { 'git+https://github.com/dntoslo/tegne#subdirectory=mcp' }
$pyVersjon = '3.12'

function Skriv($t, $farge = 'Gray') { Write-Host $t -ForegroundColor $farge }

Skriv "`nDNT Tegn: kobler Claude til tegneprogrammet`n" 'Cyan'

# 1. Claude-appen må være lukket, ellers kan den skrive over oppsettfila når den avsluttes
Skriv '1/4 Sjekker at Claude-appen er lukket ...'
$app = Get-Process -Name 'Claude' -ErrorAction SilentlyContinue
if ($app) {
    $svar = Read-Host 'Claude-appen kjører og må lukkes. Lukke den nå? (j/n)'
    if ($svar -notmatch '^[jJyY]') { Skriv 'Avbrutt. Lukk Claude-appen (også fra ikonet ved klokka) og kjør kommandoen på nytt.' 'Yellow'; return }
    $app | Stop-Process -Force
    Start-Sleep -Seconds 3
}

# uv (det samme som SketchUp MCP bruker)
$uv = Get-Command uv -ErrorAction SilentlyContinue
if (-not $uv) {
    $lokal = Join-Path $env:USERPROFILE '.local\bin\uv.exe'
    if (Test-Path $lokal) { $uv = Get-Item $lokal }
}
if (-not $uv) {
    Skriv 'Fant ikke uv, som trengs for å installere MCP-serveren.' 'Yellow'
    $svar = Read-Host 'Installere uv fra astral.sh nå? (j/n)'
    if ($svar -notmatch '^[jJyY]') { Skriv 'Avbrutt. Installer uv (https://docs.astral.sh/uv/) og kjør kommandoen på nytt.' 'Yellow'; return }
    powershell -NoProfile -ExecutionPolicy ByPass -Command "irm https://astral.sh/uv/install.ps1 | iex"
    $lokal = Join-Path $env:USERPROFILE '.local\bin\uv.exe'
    if (-not (Test-Path $lokal)) { Skriv "uv ble installert, men $lokal ble ikke funnet." 'Red'; return }
    $uv = Get-Item $lokal
}
$uvExe = if ($uv.Source) { $uv.Source } else { $uv.FullName }

# 2. MCP-serveren (oppdateres hvis den finnes)
Skriv '2/4 Installerer MCP-serveren dnt-tegn-mcp (kan ta et par minutter første gang) ...'
$ErrorActionPreference = 'Continue'
& $uvExe tool install --force --quiet --python $pyVersjon $kilde
if ($LASTEXITCODE -ne 0) {
    # Bedriftsnett med sertifikatinspeksjon: prøv igjen med Windows sine sertifikater
    Skriv 'Prøver på nytt med Windows sine sertifikater ...' 'Yellow'
    $env:UV_SYSTEM_CERTS = '1'; $env:UV_NATIVE_TLS = '1'
    & $uvExe tool install --force --quiet --python $pyVersjon $kilde
}
$ErrorActionPreference = 'Stop'
if ($LASTEXITCODE -ne 0) { Skriv 'Installasjonen feilet (se meldingen over). Ingenting i Claude er endret.' 'Red'; return }
$bin = (& $uvExe tool dir --bin).Trim()
$exe = Join-Path $bin 'dnt-tegn-mcp.exe'
if (-not (Test-Path $exe)) { Skriv "Fant ikke $exe etter installasjonen. Ingenting i Claude er endret." 'Red'; return }

# 3. Oppsettfilene til Claude-appen. Ulike versjoner av appen bruker ulike steder:
#    %APPDATA%\Claude (vanlig installasjon), Microsoft Store-varianten under %LOCALAPPDATA%\Packages\Claude_*,
#    og nyere versjoner %LOCALAPPDATA%\Claude-Data\claude_*. Den vanlige skrives alltid, de andre når mappa finnes.
Skriv '3/4 Legger DNT Tegn inn i Claude-appen ...'
$filer = @(Join-Path $env:APPDATA 'Claude\claude_desktop_config.json')
$pakker = Join-Path $env:LOCALAPPDATA 'Packages'
if (Test-Path $pakker) {
    Get-ChildItem $pakker -Directory -Filter 'Claude_*' -ErrorAction SilentlyContinue | ForEach-Object {
        $d = Join-Path $_.FullName 'LocalCache\Roaming\Claude'
        if (Test-Path $d) { $filer += (Join-Path $d 'claude_desktop_config.json') }
    }
}
$data = Join-Path $env:LOCALAPPDATA 'Claude-Data'
if (Test-Path $data) {
    Get-ChildItem $data -Directory -Filter 'claude_*' -ErrorAction SilentlyContinue | ForEach-Object {
        $filer += (Join-Path $_.FullName 'claude_desktop_config.json')
    }
}

# Flettes med Python (som merge_config.py for SketchUp): rører ingenting annet i fila, sikkerhetskopi med tidsstempel,
# avbryter uten å skrive hvis fila ikke er gyldig JSON.
$flett = @'
import json, os, shutil, sys
from datetime import datetime
cfg, exe = sys.argv[1], sys.argv[2]
data = {}
if os.path.isfile(cfg):
    with open(cfg, "r", encoding="utf-8-sig") as f:
        raw = f.read()
    if raw.strip():
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            print(f"FEIL: {cfg} er ikke gyldig JSON ({e}). Fila er ikke endret.")
            sys.exit(2)
    if not isinstance(data, dict):
        print(f"FEIL: {cfg} har uventet innhold. Fila er ikke endret.")
        sys.exit(2)
    backup = cfg + ".backup-" + datetime.now().strftime("%Y%m%d-%H%M%S")
    shutil.copy2(cfg, backup)
    print(f"    Sikkerhetskopi: {backup}")
else:
    os.makedirs(os.path.dirname(cfg), exist_ok=True)
servers = data.get("mcpServers")
if not isinstance(servers, dict):
    servers = {}
servers["dnt-tegn"] = {"command": exe, "args": []}
data["mcpServers"] = servers
tmp = cfg + ".tmp"
with open(tmp, "w", encoding="utf-8", newline="\n") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write("\n")
os.replace(tmp, cfg)
print(f"    {cfg}")
'@
$flettFil = Join-Path $env:TEMP 'dnt_tegn_flett_oppsett.py'
[IO.File]::WriteAllText($flettFil, $flett, (New-Object System.Text.UTF8Encoding($false)))
$feil = 0
foreach ($fil in $filer) {
    & $uvExe run --no-project --quiet --python $pyVersjon python $flettFil $fil $exe
    if ($LASTEXITCODE -ne 0) { $feil++; Skriv "    Klarte ikke å oppdatere $fil. Legg inn dnt-tegn for hånd, se README." 'Red' }
}
Remove-Item $flettFil -ErrorAction SilentlyContinue

# Claude Code i terminalen, hvis det er installert (Code-fanen i Claude-appen bruker oppsettfila over)
$claude = Get-Command claude -ErrorAction SilentlyContinue
if ($claude -and -not $env:DNT_TEGN_KILDE) {
    & claude mcp remove --scope user dnt-tegn *> $null
    & claude mcp add --scope user dnt-tegn -- $exe *> $null
    if ($LASTEXITCODE -eq 0) { Skriv '    Claude Code (gjelder alle mapper)' }
}

if ($feil) { Skriv "4/4 Ferdig, men $feil oppsettfil(er) ble ikke oppdatert (se over).`n" 'Yellow' } else { Skriv "4/4 Ferdig.`n" 'Green' }
Skriv 'Start Claude-appen igjen.' 'Cyan'
Skriv 'Be så Claude for eksempel: «Tegn en utebod på 3 x 2 meter i DNT Tegn med pulttak.»'
Skriv 'DNT Tegn åpnes i et eget Edge-vindu første gang Claude bruker det.'

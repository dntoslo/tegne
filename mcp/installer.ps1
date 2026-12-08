# Kobler Claude til DNT Tegn: installerer MCP-serveren og legger den inn i Claude Desktop.
# Kjøres i PowerShell med:
#   irm https://raw.githubusercontent.com/dntoslo/tegne/main/mcp/installer.ps1 | iex
# Kan kjøres på nytt for å oppdatere. Andre MCP-servere i oppsettet (for eksempel sketchup) blir stående.
# Krever ikke administrator. Lager en sikkerhetskopi av Claude-oppsettet før det endres.

$ErrorActionPreference = 'Stop'
$kilde = if ($env:DNT_TEGN_KILDE) { $env:DNT_TEGN_KILDE } else { 'git+https://github.com/dntoslo/tegne#subdirectory=mcp' }

function Skriv($t, $farge = 'Gray') { Write-Host $t -ForegroundColor $farge }

Skriv "`nDNT Tegn: kobler Claude til tegneprogrammet`n" 'Cyan'

# 1. uv (det samme som SketchUp-MCP-en bruker)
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
    $uv = Get-Item (Join-Path $env:USERPROFILE '.local\bin\uv.exe')
}
$uvExe = if ($uv.Source) { $uv.Source } else { $uv.FullName }

# 2. MCP-serveren (oppdateres hvis den finnes)
Skriv '1/3 Installerer MCP-serveren dnt-tegn-mcp ...'
& $uvExe tool install --force --quiet $kilde
if ($LASTEXITCODE -ne 0) { Skriv 'Installasjonen feilet (se meldingen over). Ingenting i Claude er endret.' 'Red'; return }
$bin = (& $uvExe tool dir --bin).Trim()
$exe = Join-Path $bin 'dnt-tegn-mcp.exe'
if (-not (Test-Path $exe)) { Skriv "Fant ikke $exe etter installasjonen. Ingenting i Claude er endret." 'Red'; return }

# 3. Claude Desktop-oppsettet (vanlig installasjon, og Microsoft Store-varianten hvis den finnes)
Skriv '2/3 Legger DNT Tegn inn i Claude Desktop ...'
$filer = @(Join-Path $env:APPDATA 'Claude\claude_desktop_config.json')
$pakker = Join-Path $env:LOCALAPPDATA 'Packages'
if (Test-Path $pakker) {
    Get-ChildItem $pakker -Directory -Filter 'Claude_*' -ErrorAction SilentlyContinue | ForEach-Object {
        $f = Join-Path $_.FullName 'LocalCache\Roaming\Claude\claude_desktop_config.json'
        if (Test-Path $f) { $filer += $f }
    }
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
foreach ($fil in $filer) {
    $mappe = Split-Path $fil
    if (-not (Test-Path $mappe)) { New-Item -ItemType Directory -Force $mappe | Out-Null }
    $cfg = $null
    if (Test-Path $fil) {
        $tekst = [IO.File]::ReadAllText($fil)
        if ($tekst.Trim()) {
            try { $cfg = $tekst | ConvertFrom-Json }
            catch { Skriv "Klarte ikke å lese $fil (ugyldig JSON). Den er ikke endret. Legg inn dnt-tegn for hånd, se README." 'Red'; continue }
        }
        Copy-Item $fil "$fil.bak" -Force
    }
    if (-not $cfg) { $cfg = New-Object PSObject }
    if (-not $cfg.PSObject.Properties['mcpServers']) { $cfg | Add-Member -NotePropertyName mcpServers -NotePropertyValue (New-Object PSObject) }
    $server = New-Object PSObject -Property ([ordered]@{ command = $exe; args = @() })
    if ($cfg.mcpServers.PSObject.Properties['dnt-tegn']) { $cfg.mcpServers.'dnt-tegn' = $server }
    else { $cfg.mcpServers | Add-Member -NotePropertyName 'dnt-tegn' -NotePropertyValue $server }
    [IO.File]::WriteAllText($fil, ($cfg | ConvertTo-Json -Depth 32), $utf8)
    Skriv "    $fil"
}

# 4. Claude Code, hvis det er installert
$claude = Get-Command claude -ErrorAction SilentlyContinue
if ($claude -and -not $env:DNT_TEGN_KILDE) {
    & claude mcp remove --scope user dnt-tegn *> $null
    & claude mcp add --scope user dnt-tegn -- $exe *> $null
    if ($LASTEXITCODE -eq 0) { Skriv '    Claude Code (gjelder alle mapper)' }
}

Skriv "3/3 Ferdig.`n" 'Green'
Skriv 'Start Claude Desktop på nytt (avslutt helt fra ikonet ved klokka, og åpne igjen).' 'Cyan'
Skriv 'Be så Claude for eksempel: «Tegn en utebod på 3 x 2 meter i DNT Tegn med pulttak.»'
Skriv 'DNT Tegn åpnes i et eget Edge-vindu første gang Claude bruker det.'

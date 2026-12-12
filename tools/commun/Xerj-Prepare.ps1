<#
.SYNOPSIS
Prépare XERJ pour un projet : nœud démarré, index à jour. Aucun token consommé.

.DESCRIPTION
À lancer depuis la racine du projet (tools/commun/Xerj-Prepare.ps1), avant une session d'agent taguée
« XERJ : oui ». Les outils XERJ sont dans ../_outils/xerj/ (dépôt frère, ADR-027).
  1. Cherche le binaire épinglé et démarre le nœud local s'il ne répond pas.
  2. Compare l'empreinte du dépôt (HEAD + fichiers modifiés ou non suivis) à celle du dernier index ;
     identique : rien à faire.
  3. Sinon lance `xerj autoindex` (une reprise automatique si la finalisation échoue, défaut connu de la
     rc.106), avec un délai total borné.
  4. Écrit la nouvelle empreinte seulement si l'index a abouti.
Le script ne bloque jamais la tâche : il sort en 1 quand XERJ n'est pas utilisable, et l'appelant lance alors
l'agent sans XERJ.

Codes de sortie : 0 index prêt et à jour, 1 XERJ inutilisable (repli sans XERJ), 2 erreur d'usage.
Dernière ligne de sortie : « XERJ=pret » ou « XERJ=repli: <raison> ».
#>
[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path,
    [string]$Url = 'http://127.0.0.1:9200',
    [string]$Prefix,
    [string]$ToolsDir,
    [int]$TimeoutSeconds = 300,
    [string[]]$Exclude = @(),
    [switch]$Force
)

try { [Console]::OutputEncoding = [Text.UTF8Encoding]::new() } catch { }
$ErrorActionPreference = 'Stop'

function Out-Repli([string]$why) { Write-Output "XERJ=repli: $why"; exit 1 }

$Root = (Resolve-Path -LiteralPath $Root).Path
$tools = if ($ToolsDir) { $ToolsDir } else { Join-Path (Split-Path -Parent $Root) '_outils\xerj' }
if (-not (Test-Path -LiteralPath $tools)) { Out-Repli "dossier ../_outils/xerj introuvable depuis $Root" }
$exe = Get-ChildItem -Path (Join-Path $tools 'bin') -Recurse -Filter xerj.exe -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $exe) { Out-Repli 'xerj.exe absent de _outils/xerj/bin' }
$exe = $exe.FullName
$data = Join-Path $tools 'data'
if (-not $Prefix) {
    # Un préfixe par dossier ; [a-z0-9] séparés par des tirets, comme l'exige XERJ.
    $Prefix = ((Split-Path -Leaf $Root).ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
}
$state = Join-Path $tools "state\$Prefix"
New-Item -ItemType Directory -Force -Path $state | Out-Null
$stamp = Join-Path $state 'fingerprint.txt'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Out-Repli 'git introuvable' }
$head = (& git -C $Root rev-parse HEAD 2>$null)
if ($LASTEXITCODE -ne 0) { Out-Repli "$Root n'est pas un dépôt Git" }

# --- Nœud ----------------------------------------------------------------------------------------------
function Test-Node {
    try {
        Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop | Out-Null
        return $true
    } catch {
        # Une réponse HTTP (401 comprise) prouve que le nœud écoute.
        return ($null -ne $_.Exception.Response)
    }
}
if (-not (Test-Node)) {
    # Mode lexical : l'index est lexical ; le modèle neuronal par défaut coûterait ≈ 700 Mo de RAM et du CPU en tâche de fond pour rien.
    Write-Output 'Nœud XERJ arrêté : démarrage.'
    New-Item -ItemType Directory -Force -Path $data | Out-Null
    # Start-Process et non `& ... | Out-Null` : le nœud détaché hérite du tube de sortie et le garderait ouvert.
    Start-Process -FilePath $exe -ArgumentList @('--detach', '--data-dir', $data, '--embed-mode', 'lexical') -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $state 'node-start.out.txt') -RedirectStandardError (Join-Path $state 'node-start.err.txt')
    $up = $false
    for ($i = 0; $i -lt 20 -and -not $up; $i++) { Start-Sleep -Seconds 1; $up = Test-Node }
    if (-not $up) { Out-Repli 'le nœud ne répond pas après 20 s (voir data/node.log)' }
}
$keyFile = Join-Path $data 'admin.key'
if (-not (Test-Path -LiteralPath $keyFile)) { Out-Repli 'data/admin.key absent' }
$env:XERJ_API_KEY = (Get-Content -LiteralPath $keyFile -Raw).Trim()
$env:XERJ_DISABLE_FEEDBACK = 'true'

# --- Fraîcheur -----------------------------------------------------------------------------------------
$sb = [Text.StringBuilder]::new()
[void]$sb.AppendLine($head)
foreach ($f in (& git -C $Root ls-files -m -o --exclude-standard)) {
    $p = Join-Path $Root $f
    if (Test-Path -LiteralPath $p -PathType Leaf) {
        $i = Get-Item -LiteralPath $p
        [void]$sb.AppendLine("$f|$($i.Length)|$($i.LastWriteTimeUtc.Ticks)")
    } else { [void]$sb.AppendLine("$f|supprime") }
}
$sha = [Security.Cryptography.SHA256]::Create()
$fingerprint = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sb.ToString()))) -replace '-', '')
if (-not $Force -and (Test-Path -LiteralPath $stamp) -and ((Get-Content -LiteralPath $stamp -Raw).Trim() -eq $fingerprint)) {
    Write-Output "Index $Prefix déjà à jour."
    Write-Output 'XERJ=pret'
    exit 0
}

# --- Indexation ----------------------------------------------------------------------------------------
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$extra = @()
foreach ($e in $Exclude) { $extra += @('--exclude', $e) }
$ok = $false
$reason = ''
for ($attempt = 1; $attempt -le 2 -and -not $ok; $attempt++) {
    $left = [int]($deadline - (Get-Date)).TotalMilliseconds
    if ($left -le 0) { $reason = "délai de $TimeoutSeconds s dépassé"; break }
    $out = Join-Path $state "index$attempt.out.txt"
    $err = Join-Path $state "index$attempt.err.txt"
    $a = @('autoindex', $Root, '--url', $Url, '--prefix', $Prefix, '--state-dir', $state,
        '--no-graph', '--no-semantic', '--progress', 'plain', '--disable-feedback') + $extra
    if ($attempt -gt 1 -and (Select-String -Path (Join-Path $state "index$($attempt - 1).err.txt") -Pattern 'stale-resume-plan' -Quiet)) { $a += '--fresh' }
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $proc = Start-Process -FilePath $exe -ArgumentList $a -NoNewWindow -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
    # Sans cette lecture, PowerShell 5.1 perd le code de sortie d'un processus redirigé.
    $null = $proc.Handle
    if (-not $proc.WaitForExit($left)) {
        try { $proc.Kill() } catch { }
        $reason = "délai de $TimeoutSeconds s dépassé (tentative $attempt)"
        break
    }
    Write-Output ("Tentative {0} : code {1} en {2:N0} s." -f $attempt, $proc.ExitCode, $sw.Elapsed.TotalSeconds)
    # 0 : terminé ; 3 : « completed-with-junk », binaires ignorés, index utilisable.
    if ($proc.ExitCode -eq 0 -or $proc.ExitCode -eq 3) { $ok = $true } else { $reason = "autoindex code $($proc.ExitCode) (voir $err)" }
}
if (-not $ok) { Out-Repli $reason }

Set-Content -LiteralPath $stamp -Value $fingerprint -Encoding ascii
Write-Output 'XERJ=pret'
exit 0

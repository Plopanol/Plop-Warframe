<#
.SYNOPSIS
Installe le binaire XERJ épinglé dans ../_outils/xerj/bin/ après vérification du SHA-256.

.DESCRIPTION
Remplace un dépôt Git sur _outils : le dossier ne versionne rien de reconstructible, ce script le reconstruit.
Télécharge l'archive et son fichier .sha256 depuis la page de versions du projet XERJ, refuse une somme
différente, extrait dans bin/<nom de l'archive>/. Ne démarre aucun nœud, ne touche ni data/ ni state/.
Une autre version n'est pas une mise à jour de routine : elle demande de relire les mesures (ADR-032).
Codes de sortie : 0 installé ou déjà présent, 1 échec (réseau, somme, archive).
#>
[CmdletBinding()]
param(
    [string]$Version = 'v1.0.0-rc.106',
    [string]$Target = 'x86_64-pc-windows-msvc',
    [string]$ToolsDir = (Join-Path (Split-Path -Parent (Get-Location).Path) '_outils\xerj'),
    [switch]$Force
)
try { [Console]::OutputEncoding = [Text.UTF8Encoding]::new() } catch { }
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$name = "xerj-$($Version.TrimStart('v'))-$Target"
$base = "https://github.com/xerj-org/xerj/releases/download/$Version"
$dest = Join-Path $ToolsDir "bin\$name"
if ((Test-Path -LiteralPath (Join-Path $dest 'xerj.exe')) -and -not $Force) {
    Write-Output "Déjà installé : $dest"
    exit 0
}
# Dossier de travail sous .tmp/ de la racine Git appelante (répertoire courant hors dépôt), jamais dans %TEMP%.
$repo = (Get-Location).ProviderPath
for ($part = $repo; $part; $part = [IO.Path]::GetDirectoryName($part)) {
    if (Test-Path -LiteralPath (Join-Path $part '.git')) { $repo = $part; break }
}
$tmp = Join-Path (Join-Path $repo '.tmp') ("xerj-install-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
    $zip = Join-Path $tmp "$name.zip"
    Invoke-WebRequest -Uri "$base/$name.zip" -OutFile $zip -UseBasicParsing
    # Via un fichier : Windows PowerShell 5.1 rend .Content en octets pour ce type MIME.
    Invoke-WebRequest -Uri "$base/$name.zip.sha256" -OutFile "$zip.sha256" -UseBasicParsing
    $expected = ((Get-Content -LiteralPath "$zip.sha256" -Raw) -split '\s+')[0].Trim().ToLowerInvariant()
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash.ToLowerInvariant()
    if ($expected -ne $actual) { Write-Error "SHA-256 différent : attendu $expected, obtenu $actual"; exit 1 }
    Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $tmp 'x') -Force
    $exe = Get-ChildItem -Path (Join-Path $tmp 'x') -Recurse -Filter xerj.exe | Select-Object -First 1
    if (-not $exe) { Write-Error 'xerj.exe absent de l''archive'; exit 1 }
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Copy-Item -Path (Join-Path $exe.DirectoryName '*') -Destination $dest -Recurse -Force
    Write-Output "Installé : $dest (SHA-256 de l'archive vérifié : $actual)"
    exit 0
} catch {
    Write-Error "Installation échouée : $($_.Exception.Message)"
    exit 1
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

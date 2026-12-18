#Requires -Version 7.0
<#
.SYNOPSIS
Échoue si un script du projet (tools/, hors tools/commun) écrit dans le dossier temporaire du système.
Les fichiers temporaires vont dans .tmp/ à la racine du dépôt (AGENTS.md). Codes de sortie : 0 réussi, 1 échec.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

# Patterns are written so that this file never matches itself.
$patterns = @('GetTemp(?:Path|FileName)\b', '\$env:(?:TEMP|TMP)\b')

try {
    $tools = $PSScriptRoot
    $common = Join-Path $tools 'commun'
    $scripts = @(Get-ChildItem -LiteralPath $tools -Filter '*.ps1' -File -Recurse |
        Where-Object { -not $_.FullName.StartsWith($common + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) })
    $hits = @($scripts | Select-String -Pattern $patterns)
    if ($hits.Count -gt 0) {
        foreach ($hit in $hits) {
            [Console]::Error.WriteLine(('{0}:{1} : {2}' -f [IO.Path]::GetRelativePath($tools, $hit.Path), $hit.LineNumber, $hit.Line.Trim()))
        }
        throw "Dossier temporaire du système utilisé dans $($hits.Count) ligne(s) : utiliser .tmp/ du dépôt."
    }
    Write-Output "Réussi : aucun usage du dossier temporaire du système dans $($scripts.Count) script(s) de tools/."
    exit 0
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}

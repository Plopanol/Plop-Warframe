<#
.SYNOPSIS
Lance Claude Code sur une tâche, avec XERJ chargé seulement si la fiche porte « XERJ : oui ».

.DESCRIPTION
À lancer depuis la racine du projet (tools/commun/Xerj-Agent.ps1). Le tag est posé avant le lancement, par
l'agent d'analyse des tâches (`node tools/commun/tache.mjs xerj <id> oui|non "<raison>"`), parce qu'un MCP
ne se charge pas en cours de session et que ses définitions alourdissent chaque tour.
  - XERJ : non (ou absent, ou -Xerj non) : Claude Code est lancé tel quel, sans MCP, contexte inchangé.
  - XERJ : oui : Xerj-Prepare.ps1 prépare le nœud et l'index (script, aucun token), puis Claude Code est
    lancé (puis nœud arrêté à la fin de la session) avec le MCP XERJ restreint à xerj_search, xerj_def, xerj_map et xerj_status, et une consigne de
    3 lignes ajoutée au prompt système. Si la préparation échoue, repli : lancement sans XERJ.
Les arguments de `claude` se passent par -ClaudeArgs (par exemple -ClaudeArgs @('-p', '<prompt>', '--model', 'sonnet')).

.EXAMPLE
pwsh -File tools/commun/Xerj-Agent.ps1 -Task docs/tasks/TASK-012-flux-attaque.md -ClaudeArgs @('-p', 'Traite TASK-012')
#>
[CmdletBinding(PositionalBinding = $false)]
param(
    [string]$Task,
    [ValidateSet('', 'oui', 'non')][string]$Xerj = '',
    [string]$Root = (Get-Location).Path,
    [string[]]$Exclude = @(),
    [switch]$DryRun,
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$ClaudeArgs = @()
)

try { [Console]::OutputEncoding = [Text.UTF8Encoding]::new() } catch { }
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).Path

# Tag : l'option explicite prévaut sur la fiche ; sans fiche ni option, pas de XERJ.
$tag = $Xerj
if (-not $tag -and $Task) {
    $fiche = if ([IO.Path]::IsPathRooted($Task)) { $Task } else { Join-Path $Root $Task }
    if (-not (Test-Path -LiteralPath $fiche)) { Write-Error "Fiche introuvable : $fiche"; exit 2 }
    $m = [regex]::Match((Get-Content -LiteralPath $fiche -Raw), '(?im)^[-*]\s*\*{0,2}XERJ\s*:\*{0,2}\s*(oui|non)\b')
    if ($m.Success) { $tag = $m.Groups[1].Value.ToLowerInvariant() }
}
if (-not $tag) { $tag = 'non' }

$claudeCommand = @()
if ($tag -eq 'oui') {
    $prepare = Join-Path $PSScriptRoot 'Xerj-Prepare.ps1'
    $prepareArgs = @{ Root = $Root; Exclude = $Exclude }
    & $prepare @prepareArgs | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -eq 0) {
        $tools = Join-Path (Split-Path -Parent $Root) '_outils\xerj'
        $exe = (Get-ChildItem -Path (Join-Path $tools 'bin') -Recurse -Filter xerj.exe | Sort-Object FullName -Descending | Select-Object -First 1).FullName
        $env:XERJ_EXE = $exe -replace '\\', '/'
        if (-not $env:XERJ_URL) { $env:XERJ_URL = 'http://127.0.0.1:9200' }
        # XERJ_API_KEY a été posée par Xerj-Prepare.ps1 dans ce processus ; le fichier de config n'en contient aucune.
        # Même formule que Xerj-Prepare.ps1 : l'agent doit passer ce préfixe, le défaut « ax » ne trouve rien.
        $prefix = ((Split-Path -Leaf $Root).ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
        $consigne = 'XERJ est chargé pour cette tâche (tag XERJ : oui). Passer prefix="' + $prefix + '" à chaque appel XERJ, parce que le préfixe par défaut « ax » ne trouve rien. Localiser le code par xerj_search (flux, concept) ou xerj_def (symbole), parce qu''un appel remplace plusieurs Grep et Read. Lire ensuite avec Read seulement les passages utiles. XERJ n''a pas de graphe d''appels et son index date du lancement : vérifier par Read ou Grep avant d''affirmer, et se fier à Read pour tout fichier modifié pendant la session.'
        $deny = 'xerj_memory_store', 'xerj_memory_recall', 'xerj_hub_ask', 'xerj_hub_def', 'xerj_hub_find', 'xerj_field_report'
        $allow = 'xerj_search', 'xerj_def', 'xerj_map', 'xerj_status'
        $claudeCommand = @(
            '--mcp-config', (Join-Path $tools 'mcp-xerj.json'),
            '--append-system-prompt', $consigne,
            '--allowedTools', (($allow | ForEach-Object { "mcp__xerj__$_" }) -join ','),
            '--disallowedTools', (($deny | ForEach-Object { "mcp__xerj__$_" }) -join ',')
        )
        Write-Host 'XERJ chargé (4 outils).'
    } else {
        Write-Host 'XERJ indisponible : lancement sans XERJ.'
    }
} else {
    Write-Host 'Tag XERJ : non. Lancement sans XERJ.'
}

$finalArgs = $claudeCommand + $ClaudeArgs
if ($DryRun) {
    Write-Host ('claude ' + (($finalArgs | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }) -join ' '))
    exit 0
}
Push-Location $Root
try { & claude @finalArgs; $code = $LASTEXITCODE } finally {
    Pop-Location
    # Nœud arrêté avec la tâche : inactif, il occupe ≈ 700 Mo de RAM et du CPU. Le nom du processus est contrôlé,
    # pour ne jamais tuer un PID réutilisé par un autre programme.
    if ($claudeCommand.Count -gt 0) {
        $pidFile = Join-Path (Split-Path -Parent $Root) '_outils\xerj\data\node.lock.pid'
        if (Test-Path -LiteralPath $pidFile) {
            $node = Get-Process -Id ([int](Get-Content -LiteralPath $pidFile -Raw).Trim()) -ErrorAction SilentlyContinue
            if ($node -and $node.ProcessName -eq 'xerj') { Stop-Process -Id $node.Id -Force; Write-Host 'Nœud XERJ arrêté.' }
        }
    }
}
exit $code

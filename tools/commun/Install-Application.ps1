#Requires -Version 7.0
<# Installe un livrable portable vérifié. Voir le skill installer-application. #>
[CmdletBinding(SupportsShouldProcess, ConfirmImpact='Medium')]
param(
    [Parameter(Mandatory)][string]$Livrable,
    [Parameter(Mandatory)][string]$Destination,
    [string]$NomExecutable
)

$ErrorActionPreference = 'Stop'

function Assert-PortableName([string]$Name) {
    if ($Name -in '', '.', '..' -or $Name -match '[<>:"/\\|?*\x00-\x1f]|[ .]$' -or
        $Name -match '^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³]) *(?:\.|$)') {
        throw "Nom de fichier portable invalide : $Name"
    }
}

function Get-SafeItem([string]$Path) {
    try {
        $item = Get-Item -LiteralPath $Path -Force
    } catch [System.Management.Automation.ItemNotFoundException] {
        return
    }
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Lien ou jonction refusé : $Path"
    }
    $item
}

function Assert-DirectoryPath([string]$Path) {
    for ($part = $Path; $part; $part = [IO.Path]::GetDirectoryName($part)) {
        $item = Get-SafeItem $part
        if ($item -and -not $item.PSIsContainer) {
            throw "Un fichier occupe le chemin d'un dossier : $part"
        }
    }
}

function New-InstallDirectory([string]$Path, [Collections.Generic.List[string]]$Created) {
    $missing = [Collections.Generic.Stack[string]]::new()
    for ($part = $Path; $part -and -not [IO.Directory]::Exists($part); $part = [IO.Path]::GetDirectoryName($part)) {
        $missing.Push($part)
    }
    while ($missing.Count) {
        $part = $missing.Pop()
        [IO.Directory]::CreateDirectory($part) | Out-Null
        $Created.Add($part)
    }
}

function Assert-RollbackContent($Item, [IO.Stream]$Stream) {
    if ($Item.Completed -and (Get-FileHash -InputStream $Stream -Algorithm SHA256).Hash -ne
        (Get-FileHash -LiteralPath $Item.Source -Algorithm SHA256).Hash) {
        throw "Fichier modifié depuis l'installation : $($Item.Target)"
    }
}

$work = $null
$backup = $null
$createdDirectories = [Collections.Generic.List[string]]::new()
$written = [Collections.Generic.List[object]]::new()
try {
    $caller = $ExecutionContext.SessionState.Path.CurrentFileSystemLocation.ProviderPath
    $repo = $caller
    for ($part = $caller; $part; $part = [IO.Path]::GetDirectoryName($part)) {
        if (Test-Path -LiteralPath (Join-Path $part '.git')) {
            $repo = $part
            break
        }
    }
    $tempRoot = Join-Path $repo '.tmp'
    $destPath = [IO.Path]::GetFullPath($Destination, $caller)
    $dest = [IO.Path]::TrimEndingDirectorySeparator($destPath)
    if ($dest -eq [IO.Path]::GetPathRoot($destPath)) {
        throw 'Une racine de disque ne peut pas être une destination.'
    }
    if ($dest -eq $tempRoot -or $tempRoot.StartsWith($dest + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw "La destination ne peut pas contenir le dossier de travail : $tempRoot"
    }
    foreach ($segment in $dest.Substring([IO.Path]::GetPathRoot($dest).Length).Split([IO.Path]::DirectorySeparatorChar)) {
        Assert-PortableName $segment
    }

    $source = (Resolve-Path -LiteralPath $Livrable).ProviderPath
    if (-not [IO.File]::Exists($source)) { throw 'Le livrable doit être un fichier.' }
    $hashFile = "$source.sha256"
    if (-not [IO.File]::Exists($hashFile)) { throw "Empreinte absente : $hashFile" }
    $line = [IO.File]::ReadAllText($hashFile).TrimEnd([char]13, [char]10)
    if ($line -notmatch '^([a-fA-F0-9]{64})[ \t]+\*?([^\r\n]+)$') { throw 'Fichier SHA-256 invalide.' }
    $expectedHash = $Matches[1]
    if ($Matches[2] -cne [IO.Path]::GetFileName($source)) {
        throw 'Le nom dans le fichier SHA-256 ne correspond pas au livrable.'
    }

    $extension = [IO.Path]::GetExtension($source).ToLowerInvariant()
    if ($extension -eq '.exe' -and $NomExecutable) {
        Assert-PortableName $NomExecutable
        if ([IO.Path]::GetExtension($NomExecutable) -ine '.exe' -or $NomExecutable.Length -le 4) {
            throw 'NomExecutable doit être un simple nom de fichier .exe.'
        }
    } elseif ($extension -ne '.zip') {
        throw 'Seuls les ZIP portables ou les EXE autonomes avec -NomExecutable sont acceptés.'
    }

    $sourceStream = [IO.File]::Open($source, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
    try {
        if ((Get-FileHash -InputStream $sourceStream -Algorithm SHA256).Hash -ine $expectedHash) {
            throw 'Empreinte SHA-256 incorrecte.'
        }
        $sourceStream.Position = 0

        Assert-DirectoryPath $tempRoot
        # La simulation utilise aussi cette extraction pour vérifier le plan de copie.
        $work = Join-Path $tempRoot ('plop-install-' + [guid]::NewGuid().ToString('N'))
        [IO.Directory]::CreateDirectory($work) | Out-Null
        if ($extension -eq '.zip') {
            $zip = [IO.Compression.ZipArchive]::new($sourceStream, [IO.Compression.ZipArchiveMode]::Read, $true)
            try {
                $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
                foreach ($entry in $zip.Entries) {
                    $name = $entry.FullName.Replace('\', '/')
                    $isDirectory = $name.EndsWith('/')
                    $relative = if ($isDirectory) { $name.Substring(0, $name.Length - 1) } else { $name }
                    foreach ($segment in $relative.Split('/')) {
                        Assert-PortableName $segment
                    }
                    if ((($entry.ExternalAttributes -shr 16) -band 0xF000) -eq 0xA000) {
                        throw "Lien refusé dans l'archive : $name"
                    }
                    if ($isDirectory) { continue }
                    if (-not $seen.Add($relative)) { throw "Entrée en double : $name" }
                    $file = Join-Path $work $relative
                    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file)) | Out-Null
                    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $file)
                }
            } finally { $zip.Dispose() }
        } else {
            $file = [IO.File]::Create((Join-Path $work $NomExecutable))
            try { $sourceStream.CopyTo($file) } finally { $file.Dispose() }
        }
    } finally { $sourceStream.Dispose() }

    $top = @(Get-ChildItem -LiteralPath $work -Force)
    $payload = $work
    if ($top.Count -eq 1 -and $top[0].PSIsContainer) { $payload = $top[0].FullName }
    $files = @(Get-ChildItem -LiteralPath $payload -File -Recurse -Force | Sort-Object FullName)
    if (-not ($files | Where-Object Extension -IEQ '.exe')) { throw 'Aucun exécutable dans le livrable.' }

    # Certains livrables placent le binaire dans <projet>-app/ et les notices à la racine.
    $wrapper = $null
    $rootExes = @($files | Where-Object { $_.Extension -ieq '.exe' -and $_.DirectoryName -eq $payload })
    $appDirs = @($top | Where-Object { $_.PSIsContainer -and $_.Name -match '(?i)-app$' })
    if (-not $rootExes.Count -and $appDirs.Count -eq 1 -and $payload -eq $work) {
        $wrappedExes = @($files | Where-Object { $_.Extension -ieq '.exe' -and $_.DirectoryName -eq $appDirs[0].FullName })
        if ($wrappedExes.Count -eq 1) { $wrapper = $appDirs[0].Name + [IO.Path]::DirectorySeparatorChar }
    }

    $plan = [Collections.Generic.List[object]]::new()
    $plannedPaths = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($f in $files) {
        $rel = [IO.Path]::GetRelativePath($payload, $f.FullName)
        if ($wrapper -and $rel.StartsWith($wrapper, [StringComparison]::OrdinalIgnoreCase)) {
            $rel = $rel.Substring($wrapper.Length)
        }
        if (-not $plannedPaths.Add($rel)) { throw "Chemin en double après normalisation : $rel" }
        $target = Join-Path $dest $rel
        Assert-DirectoryPath ([IO.Path]::GetDirectoryName($target))
        $existing = Get-SafeItem $target
        if ($existing.PSIsContainer) { throw "Un dossier occupe le chemin : $target" }

        $originalHash = $null
        if ($existing) {
            $originalHash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
            if ($originalHash -eq (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash) { continue }
            if ($f.Extension -notin '.exe','.dll','.pdb' -and $f.Name -notin 'CHANGELOG.md','LICENSE','LICENSE.txt','NOTICES.md','THIRD-PARTY.txt','LANCEMENT.txt') {
                throw "Fichier existant à préserver, installation interrompue : $target"
            }
        }
        $plan.Add([pscustomobject]@{ Source=$f.FullName; Target=$target; Relative=$rel; OriginalHash=$originalHash; Completed=$false })
    }

    foreach ($rel in $plannedPaths) {
        for ($parent = [IO.Path]::GetDirectoryName($rel); $parent; $parent = [IO.Path]::GetDirectoryName($parent)) {
            if ($plannedPaths.Contains($parent)) { throw "Collision entre fichier et dossier après normalisation : $parent" }
        }
    }

    Write-Output "Livrable vérifié : $source"
    Write-Output "Destination : $dest ; fichiers à copier : $($plan.Count)"
    foreach ($item in $plan) { Write-Output "  $($item.Relative)" }
    if ($plan.Count -eq 0 -or -not $PSCmdlet.ShouldProcess($dest, 'Installer les fichiers listés')) { return }

    $backup = Join-Path $tempRoot ('plop-install-backup-' + [guid]::NewGuid().ToString('N'))
    [IO.Directory]::CreateDirectory($backup) | Out-Null
    foreach ($item in $plan) {
        if ($item.OriginalHash) {
            Assert-DirectoryPath ([IO.Path]::GetDirectoryName($item.Target))
            $null = Get-SafeItem $item.Target
            $saved = Join-Path $backup $item.Relative
            [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($saved)) | Out-Null
            [IO.File]::Copy($item.Target, $saved)
            if ((Get-FileHash -LiteralPath $saved -Algorithm SHA256).Hash -ne $item.OriginalHash) {
                throw "Fichier modifié pendant la préparation de l'installation : $($item.Target)"
            }
        }
    }

    foreach ($item in $plan) {
        $targetParent = [IO.Path]::GetDirectoryName($item.Target)
        Assert-DirectoryPath $targetParent
        $null = Get-SafeItem $item.Target
        New-InstallDirectory $targetParent $createdDirectories

        $inputFile = [IO.File]::OpenRead($item.Source)
        try {
            $mode = if ($item.OriginalHash) { [IO.FileMode]::Open } else { [IO.FileMode]::CreateNew }
            $outputFile = [IO.File]::Open($item.Target, $mode, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
            try {
                if ($item.OriginalHash -and (Get-FileHash -InputStream $outputFile -Algorithm SHA256).Hash -ne $item.OriginalHash) {
                    throw "Fichier modifié pendant l'installation : $($item.Target)"
                }
                $written.Add($item)
                $outputFile.Position = 0
                $outputFile.SetLength(0)
                $inputFile.CopyTo($outputFile)
                $outputFile.Flush()
                $item.Completed = $true
            } finally { $outputFile.Dispose() }
        } finally { $inputFile.Dispose() }
        Write-Verbose "Fichier copié : $($item.Target)"
    }
    Write-Output 'Installation terminée.'
} catch {
    $failure = $_
    $rollbackErrors = [Collections.Generic.List[string]]::new()
    for ($i = $written.Count - 1; $i -ge 0; $i--) {
        $item = $written[$i]
        try {
            Assert-DirectoryPath ([IO.Path]::GetDirectoryName($item.Target))
            $target = Get-SafeItem $item.Target
            if ($item.OriginalHash) {
                $savedFile = [IO.File]::OpenRead((Join-Path $backup $item.Relative))
                try {
                    $targetFile = [IO.File]::Open($item.Target, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
                    try {
                        Assert-RollbackContent $item $targetFile
                        $targetFile.Position = 0
                        $targetFile.SetLength(0)
                        $savedFile.CopyTo($targetFile)
                    } finally { $targetFile.Dispose() }
                } finally { $savedFile.Dispose() }
            } elseif ($target) {
                $targetFile = [IO.File]::Open($item.Target, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Delete)
                try {
                    Assert-RollbackContent $item $targetFile
                    [IO.File]::Delete($item.Target)
                } finally { $targetFile.Dispose() }
            }
        } catch { $rollbackErrors.Add("$($item.Target) : $($_.Exception.Message)") }
    }
    for ($i = $createdDirectories.Count - 1; $i -ge 0; $i--) {
        $directory = $createdDirectories[$i]
        try {
            Assert-DirectoryPath ([IO.Path]::GetDirectoryName($directory))
            $item = Get-SafeItem $directory
            if ($item -and [IO.Directory]::GetFileSystemEntries($directory).Length -eq 0) {
                [IO.Directory]::Delete($directory)
            }
        } catch { $rollbackErrors.Add("$directory : $($_.Exception.Message)") }
    }
    if ($rollbackErrors.Count) {
        $keep = $backup
        $backup = $null
        [Console]::Error.WriteLine("Restauration incomplète ; sauvegarde conservée : $keep")
        foreach ($message in $rollbackErrors) { [Console]::Error.WriteLine($message) }
    }
    [Console]::Error.WriteLine("Installation échouée : $($failure.Exception.Message)")
    exit 1
} finally {
    foreach ($directory in $work, $backup) {
        if ($directory -and [IO.Directory]::Exists($directory)) {
            try {
                Assert-DirectoryPath $directory
                [IO.Directory]::Delete($directory, $true)
            } catch { Write-Warning "Nettoyage impossible : $directory" }
        }
    }
}

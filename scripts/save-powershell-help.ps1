<#
.SYNOPSIS
    Save offline PowerShell help for installed modules into docs\sources\official-help.

.DESCRIPTION
    Runs Save-Help in a child Windows PowerShell process for each module, with a
    per-attempt timeout (default 120 seconds). Best effort: failures/timeouts are
    reported and do not abort the remaining modules.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File D:\qwen-finetune\scripts\save-powershell-help.ps1
#>
[CmdletBinding()]
param(
    [string]$DestinationPath,
    [string[]]$Modules = @(
        'Microsoft.PowerShell.Management',
        'Microsoft.PowerShell.Core',
        'Microsoft.PowerShell.Utility',
        'Microsoft.PowerShell.Diagnostics',
        'Microsoft.PowerShell.Security',
        'NetTCPIP',
        'Storage',
        'ScheduledTasks',
        'NetSecurity',
        'NetAdapter',
        'DnsClient',
        'NetConnection',
        'CimCmdlets',
        'Defender',
        'BitLocker',
        'PrintManagement',
        'PnpDevice',
        'Appx',
        'Dism',
        'PackageManagement',
        'PowerShellGet'
    ),
    [int]$TimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
if (-not $DestinationPath) {
    $DestinationPath = Join-Path $repoRoot 'docs\sources\official-help'
}
New-Item -ItemType Directory -Path $DestinationPath -Force | Out-Null
$DestinationPath = (Resolve-Path -LiteralPath $DestinationPath).Path

function ConvertTo-PsSingleQuoted([string]$Value) {
    return $Value.Replace("'", "''")
}

$results = @()
foreach ($module in $Modules) {
    $safeDest = ConvertTo-PsSingleQuoted $DestinationPath
    $safeModule = ConvertTo-PsSingleQuoted $module
    $inner = "`$ProgressPreference='SilentlyContinue'; try { Save-Help -DestinationPath '$safeDest' -Module '$safeModule' -Force -ErrorAction Stop; exit 0 } catch { Write-Output (`$_.Exception.Message); exit 1 }"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($inner))

    $stamp = [guid]::NewGuid().ToString('N')
    $outFile = Join-Path $env:TEMP ("save-help-" + $stamp + ".out")
    $errFile = Join-Path $env:TEMP ("save-help-" + $stamp + ".err")
    $status = 'unknown'
    $message = ''
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $p = Start-Process -FilePath 'powershell.exe' `
            -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-OutputFormat', 'Text', '-EncodedCommand', $encoded) `
            -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru -WindowStyle Hidden
        $finished = $p.WaitForExit($TimeoutSeconds * 1000)
        $sw.Stop()
        if (-not $finished) {
            try { $p.Kill() } catch { }
            $status = "TIMEOUT (${TimeoutSeconds}s)"
        } else {
            $status = "exit=$($p.ExitCode) ($([math]::Round($sw.Elapsed.TotalSeconds, 1))s)"
            if (Test-Path -LiteralPath $outFile) {
                $outText = ([System.IO.File]::ReadAllText($outFile)).Trim()
                $msgLine = ($outText -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 1)
                if ($msgLine) { $message = $msgLine }
            }
            if (-not $message -and (Test-Path -LiteralPath $errFile)) {
                $errText = ([System.IO.File]::ReadAllText($errFile)).Trim()
                $msgLine = ($errText -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 1)
                if ($msgLine) { $message = $msgLine }
            }
        }
    } catch {
        $sw.Stop()
        $status = 'ERROR'
        $message = $_.Exception.Message
    } finally {
        Remove-Item -LiteralPath $outFile, $errFile -Force -ErrorAction SilentlyContinue
    }
    $results += [pscustomobject]@{ Module = $module; Status = $status; Message = $message.Substring(0, [Math]::Min(120, $message.Length)) }
    Write-Output ("{0,-36} | {1,-24} | {2}" -f $module, $status, $message.Substring(0, [Math]::Min(120, $message.Length)))
}

$cabs = @(Get-ChildItem -LiteralPath $DestinationPath -Filter '*.cab' -File -ErrorAction SilentlyContinue)
$total = @(Get-ChildItem -LiteralPath $DestinationPath -File -ErrorAction SilentlyContinue)
Write-Output ''
Write-Output ("Saved help package files: {0} ({1} .cab) in {2}" -f $total.Count, $cabs.Count, $DestinationPath)
$results | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $DestinationPath 'save-help-summary.json') -Encoding UTF8
Write-Output ("Summary JSON: {0}" -f (Join-Path $DestinationPath 'save-help-summary.json'))

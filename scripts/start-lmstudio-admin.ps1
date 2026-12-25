# Restart LM Studio once as Administrator.
# Closes any existing non-elevated LM Studio + system-cmd MCP processes first,
# so the new instance really inherits the Administrator token. The MCP server
# then runs elevated:true commands directly without a UAC prompt each time.
$exe = Join-Path $env:LOCALAPPDATA 'Programs\LM Studio\LM Studio.exe'
if (-not (Test-Path -LiteralPath $exe)) {
    Write-Error "LM Studio not found at $exe"
    exit 1
}

Write-Host 'Closing existing LM Studio processes...'
Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'system-cmd\\server\.mjs' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-Process -Name 'LM Studio', 'llama-server', 'lms' -ErrorAction SilentlyContinue |
    Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

Start-Process -FilePath $exe -Verb RunAs
Write-Host 'LM Studio launched as Administrator. Approve the single UAC prompt, then open Chat.'

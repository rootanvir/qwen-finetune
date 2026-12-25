#!/usr/bin/env node
// system-cmd MCP server (stdio, newline-delimited JSON-RPC 2.0)
// Node.js built-ins only. Full local Windows repair/execution tools.
// Read-only convenience tools use validated parameters passed via environment
// variables to PowerShell; run_command and create_restore_point are unrestricted.

import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DIR = path.resolve(__dirname, '..', '..');
const LOG_DIR = path.join(BASE_DIR, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'mcp-calls.log');
const TMP_DIR = path.join(LOG_DIR, 'tmp');
const PS_EXE = 'powershell.exe';
const CMD_EXE = process.env.ComSpec || 'cmd.exe';
const PROTOCOL_VERSION = '2024-11-05';
const MAX_READ_OUTPUT = 4000;
const MAX_CMD_OUTPUT = 8000;
const READ_TIMEOUT_MS = 30000;
const CONFIRM_TITLE = 'LM Studio wants to run a critical command';

// If LM Studio itself was started as Administrator, this MCP server inherits
// the elevated token. Detect that once so elevated:true calls run directly
// instead of launching a new UAC prompt for every command.
function detectElevated() {
  if (process.platform !== 'win32') return false;
  try {
    const out = execFileSync(
      PS_EXE,
      ['-NoProfile', '-NonInteractive', '-Command',
        "([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)"],
      { encoding: 'utf8', timeout: 10000, windowsHide: true }
    );
    return /^true$/i.test(String(out).trim());
  } catch {
    return false;
  }
}
const CURRENTLY_ELEVATED = detectElevated();

const PS_PREFIX = [
  "$ErrorActionPreference = 'Continue'",
  "$ProgressPreference = 'SilentlyContinue'",
  "$OutputEncoding = [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)",
  ''
].join('\n');

const RUN_EPILOGUE = [
  '',
  'if (-not $?) {',
  '  if ($LASTEXITCODE -is [int] -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }',
  '  exit 1',
  '}',
  'exit 0',
  ''
].join('\n');

// ---------------------------------------------------------------------------
// Critical-command detection (the ONLY safeguard; no blocking, only confirms)
// ---------------------------------------------------------------------------
const CMD_POS = String.raw`(?:^|[;&|(\r\n` + '`' + String.raw`{]|\bcmd(?:\.exe)?\s+\/c\s+["']?)`;
const CMD_POS_REGEXES = [
  // PowerShell aliases for Remove-Item at a command position, plus cmd /c aliases.
  new RegExp(CMD_POS + String.raw`\s*@?["']?(?:rmdir|erase|del|rm|ri|rd)(?:\.exe)?(?![\w-])`, 'i'),
  // cmd-style "format" at a command position (avoids Format-Table / Format-List).
  new RegExp(CMD_POS + String.raw`\s*@?["']?format(?:\.com)?(?![\w-])`, 'i'),
  // delete/remove aliases with destructive cmd flags even when not at command position.
  /\bdel(?:\.exe)?\b[^\r\n]*\s\/[a-z]*(?:f|q|s)[a-z]*(?=\s|$)/i,
  /\br(?:d|mdir)(?:\.exe)?\b[^\r\n]*\s\/s(?=\s|$)/i
];

const CRITICAL_PATTERNS = [
  // PowerShell destructive cmdlets / providers
  /\b(?:Remove-Item|Remove-ItemProperty|Clear-Item)\b/i,
  /\b(?:Remove-AppxPackage|Remove-AppxProvisionedPackage|Uninstall-Package)\b/i,
  /\b(?:Clear-Disk|Initialize-Disk|Remove-Partition|Format-Volume)\b/i,
  /\b(?:bcdedit|vssadmin|diskpart|wbadmin|chkdsk|takeown|icacls|cipher|cleanmgr|fsutil)\b/i,
  // Registry-affecting cmdlets
  /\bset-itemproperty\b[^\r\n;|]*(?:hklm|hkcu|hkcr|hku|hkey_local_machine|hkey_current_user|hkey_classes_root|hkey_users|registry::)/i,
  /\bnew-itemproperty\b/i,
  // Service / process / session / computer state
  /\b(?:Stop-Service|Set-Service|Disable-Service|Restart-Service|Stop-Process)\b/i,
  /\b(?:Restart-Computer|Stop-Computer|Clear-RecycleBin)\b/i,
  /\b(?:Set-ExecutionPolicy|Set-MpPreference|Add-MpPreference|Remove-MpPreference)\b/i,
  /\b(?:Remove-LocalUser|Disable-LocalUser|Enable-LocalUser)\b/i,
  /\b(?:Enable-BitLocker|Suspend-BitLocker|Disable-BitLocker|Remove-BitLockerKeyProtector)\b/i,
  // cmd / Windows tools
  /\bsc(?:\.exe)?\s+(?:delete|config)\b/i,
  /\breg(?:\.exe)?\s+(?:add|delete|import|restore|load|unload)\b/i,
  /\bschtasks(?:\.exe)?\b[^\r\n]*\/delete\b/i,
  /\bwinget(?:\.exe)?\b[^\r\n]*\buninstall\b/i,
  /\bmsiexec(?:\.exe)?\b[^\r\n]*\/(?:x|uninstall)\b/i,
  /\btaskkill(?:\.exe)?\b/i,
  /\bshutdown(?:\.exe)?\b/i,
  /\bnet(?:\.exe)?\s+(?:user|localgroup)\b/i,
  /\bformat\.com\b/i
];

export function needsConfirmation(commandText) {
  if (typeof commandText !== 'string' || !commandText.trim()) return false;
  for (const re of CMD_POS_REGEXES) {
    if (re.test(commandText)) return true;
  }
  for (const re of CRITICAL_PATTERNS) {
    if (re.test(commandText)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// CLI helper: node server.mjs --check-critical "<command>" -> CRITICAL/NORMAL
// ---------------------------------------------------------------------------
if (process.argv[2] === '--check-critical') {
  const text = process.argv.slice(3).join(' ');
  process.stdout.write((needsConfirmation(text) ? 'CRITICAL' : 'NORMAL') + '\n');
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function ensureLogDir() {
  try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch { /* ignore */ }
}

function ensureTmpDir() {
  ensureLogDir();
  try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch { /* ignore */ }
}

function makeRunDir() {
  ensureTmpDir();
  return fs.mkdtempSync(path.join(TMP_DIR, 'run-'));
}

function cleanupDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* ignore */ }
}

function appendLog(entry) {
  try {
    ensureLogDir();
    const record = {
      timestamp: new Date().toISOString(),
      tool: entry.tool,
      args: entry.args ?? {},
      exitCode: entry.exitCode ?? null,
      outputLength: entry.outputLength ?? 0,
      critical: entry.critical ?? null,
      confirmed: entry.confirmed ?? null
    };
    if (entry.note) record.note = entry.note;
    fs.appendFileSync(LOG_FILE, JSON.stringify(record) + '\n', 'utf8');
  } catch { /* logging must never break tool calls */ }
}

function normalizeNewlines(value) {
  return String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function decodeClixml(value) {
  return String(value)
    .replace(/_x000D__x000A_/g, '\n')
    .replace(/_x000A_/g, '\n')
    .replace(/_x000D_/g, '\r')
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

// PowerShell -EncodedCommand can wrap error records in a CLIXML envelope on stderr.
function cleanStderr(value) {
  if (!value) return '';
  const text = String(value);
  const idx = text.indexOf('#< CLIXML');
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const after = text.slice(idx);
  const parts = [...after.matchAll(/<S S="Error">([\s\S]*?)<\/S>/g)].map((m) => decodeClixml(m[1]));
  return before + parts.join('');
}

function combineOutput(stdout, stderr) {
  const out = normalizeNewlines(cleanStderr(stdout || '')).trimEnd();
  const err = normalizeNewlines(cleanStderr(stderr || '')).trimEnd();
  if (out && err) return out + '\n' + err;
  return out || err;
}

function truncateText(text, limit) {
  const s = String(text ?? '');
  if (s.length <= limit) return s;
  return s.slice(0, limit) + `\n...[truncated; ${s.length} chars total]`;
}

function writePs1(file, content) {
  // Windows PowerShell 5.1 reads BOM-less .ps1 files as ANSI; always add a UTF-8 BOM.
  fs.writeFileSync(file, '\ufeff' + content, 'utf8');
}

function killTree(pid) {
  if (!pid) return;
  try {
    const k = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    k.on('error', () => {});
  } catch { /* ignore */ }
}

function runProcess(exe, args, options = {}) {
  const {
    cwd = BASE_DIR,
    env = process.env,
    timeoutMs = 0,
    windowsHide = true
  } = options;

  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(exe, args, { cwd, env, windowsHide, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ stdout: '', stderr: String(err && err.message ? err.message : err), exitCode: null, timedOut: false, spawnError: true });
      return;
    }

    const outChunks = [];
    const errChunks = [];
    let outBytes = 0;
    let errBytes = 0;
    let timedOut = false;
    let settled = false;
    let timer = null;
    let forceTimer = null;

    const finish = (exitCode, spawnError = false) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (forceTimer) clearTimeout(forceTimer);
      resolve({
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
        exitCode,
        timedOut,
        spawnError
      });
    };

    child.stdout.on('data', (chunk) => {
      if (outBytes < 4 * 1024 * 1024) {
        outChunks.push(chunk);
        outBytes += chunk.length;
      }
    });
    child.stderr.on('data', (chunk) => {
      if (errBytes < 1024 * 1024) {
        errChunks.push(chunk);
        errBytes += chunk.length;
      }
    });
    child.on('error', (err) => {
      errChunks.push(Buffer.from(String(err && err.message ? err.message : err), 'utf8'));
      finish(null, true);
    });
    child.on('close', (code) => finish(code));

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        killTree(child.pid);
        try { child.kill(); } catch { /* ignore */ }
        forceTimer = setTimeout(() => finish(null), 3000);
        if (forceTimer.unref) forceTimer.unref();
      }, timeoutMs);
    }
  });
}

async function runPsEncoded(script, { timeoutMs = READ_TIMEOUT_MS, env = {} } = {}) {
  const full = PS_PREFIX + script;
  const encoded = Buffer.from(full, 'utf16le').toString('base64');
  return runProcess(
    PS_EXE,
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-OutputFormat', 'Text', '-EncodedCommand', encoded],
    { timeoutMs, env: { ...process.env, ...env } }
  );
}

// ---------------------------------------------------------------------------
// run_command execution (direct + elevated via Start-Process -Verb RunAs)
// ---------------------------------------------------------------------------
function buildPowerShellRunScript(commandText) {
  return PS_PREFIX + commandText + '\n' + RUN_EPILOGUE;
}

async function runCommandDirect(commandText, shell, timeoutSeconds) {
  const dir = makeRunDir();
  const timeoutMs = timeoutSeconds * 1000;
  try {
    if (shell === 'cmd') {
      const file = path.join(dir, 'command.cmd');
      fs.writeFileSync(file, '@echo off\r\nchcp 65001>nul\r\n' + commandText + '\r\n', 'utf8');
      const res = await runProcess(CMD_EXE, ['/d', '/c', file], { timeoutMs });
      return { ...res, elevationFailed: false };
    }
    const file = path.join(dir, 'command.ps1');
    writePs1(file, buildPowerShellRunScript(commandText));
    const res = await runProcess(PS_EXE, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { timeoutMs });
    return { ...res, elevationFailed: false };
  } finally {
    cleanupDir(dir);
  }
}

const OUTER_PS1 = String.raw`$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$inner = Join-Path $dir 'inner.ps1'
try {
    $pArgs = @('-NoProfile','-ExecutionPolicy','Bypass','-File',$inner)
    $p = Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $pArgs -Wait -PassThru
    Write-Output 'ELEVATION_STARTED'
} catch {
    Write-Output 'ELEVATION_FAILED'
    Write-Output $_.Exception.Message
}
`;

const INNER_PS1 = String.raw`$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$shell = ([System.IO.File]::ReadAllText((Join-Path $dir 'shell.txt'))).Trim()
$outFile = Join-Path $dir 'stdout.txt'
$errFile = Join-Path $dir 'stderr.txt'
$codeFile = Join-Path $dir 'exit.txt'
try {
    if ($shell -eq 'cmd') {
        $target = Join-Path $dir 'elevated-command.cmd'
        $p = Start-Process -FilePath $env:ComSpec -ArgumentList @('/d','/c',$target) -RedirectStandardOutput $outFile -RedirectStandardError $errFile -NoNewWindow -Wait -PassThru
    } else {
        $target = Join-Path $dir 'elevated-command.ps1'
        $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',$target) -RedirectStandardOutput $outFile -RedirectStandardError $errFile -NoNewWindow -Wait -PassThru
    }
    Set-Content -LiteralPath $codeFile -Value ([int]$p.ExitCode) -Encoding ASCII
} catch {
    Set-Content -LiteralPath $codeFile -Value 1 -Encoding ASCII
    Set-Content -LiteralPath $errFile -Value ("Elevated runner error: " + $_.Exception.Message) -Encoding UTF8
}
`;

async function runElevatedRaw({ shell, commandText, timeoutMs, extraFiles = {} }) {
  const dir = makeRunDir();
  try {
    if (shell === 'cmd') {
      fs.writeFileSync(dir + path.sep + 'elevated-command.cmd', '@echo off\r\nchcp 65001>nul\r\n' + commandText + '\r\n', 'utf8');
    } else {
      writePs1(path.join(dir, 'elevated-command.ps1'), buildPowerShellRunScript(commandText));
    }
    fs.writeFileSync(path.join(dir, 'shell.txt'), shell, 'ascii');
    for (const [name, content] of Object.entries(extraFiles)) {
      fs.writeFileSync(path.join(dir, name), content, 'utf8');
    }
    writePs1(path.join(dir, 'inner.ps1'), INNER_PS1);
    writePs1(path.join(dir, 'outer.ps1'), OUTER_PS1);

    const outer = await runProcess(
      PS_EXE,
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(dir, 'outer.ps1')],
      { timeoutMs, windowsHide: true }
    );

    const outFile = path.join(dir, 'stdout.txt');
    const errFile = path.join(dir, 'stderr.txt');
    const codeFile = path.join(dir, 'exit.txt');
    const outText = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
    const errText = fs.existsSync(errFile) ? fs.readFileSync(errFile, 'utf8') : '';
    const hasCode = fs.existsSync(codeFile);

    if (outer.timedOut) {
      return {
        stdout: outText,
        stderr: errText,
        exitCode: hasCode ? parseExitCode(fs.readFileSync(codeFile, 'utf8')) : 124,
        timedOut: true,
        elevationFailed: false
      };
    }
    if (!hasCode) {
      return {
        stdout: outText,
        stderr: errText,
        exitCode: null,
        timedOut: false,
        elevationFailed: true,
        outerStdout: outer.stdout,
        outerStderr: outer.stderr
      };
    }
    return {
      stdout: outText,
      stderr: errText,
      exitCode: parseExitCode(fs.readFileSync(codeFile, 'utf8')),
      timedOut: false,
      elevationFailed: false
    };
  } finally {
    cleanupDir(dir);
  }
}

function parseExitCode(text) {
  const s = String(text ?? '').trim();
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  return null;
}

// ---------------------------------------------------------------------------
// Native Yes/No confirmation dialog (WinForms MessageBox, TopMost, default No)
// ---------------------------------------------------------------------------
function buildDialogScript(title, body) {
  const titleB64 = Buffer.from(title, 'utf8').toString('base64');
  const bodyB64 = Buffer.from(body, 'utf8').toString('base64');
  return [
    "$ErrorActionPreference = 'Stop'",
    'try {',
    '  Add-Type -AssemblyName System.Windows.Forms',
    '  Add-Type -AssemblyName System.Drawing',
    `  $title = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${titleB64}'))`,
    `  $body = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${bodyB64}'))`,
    '  $owner = New-Object System.Windows.Forms.Form',
    '  $owner.TopMost = $true',
    '  $owner.ShowInTaskbar = $false',
    '  $owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen',
    '  $owner.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None',
    '  $owner.Size = New-Object System.Drawing.Size(1, 1)',
    '  $owner.Opacity = 0',
    '  $owner.Show()',
    '  $owner.Activate()',
    '  $r = [System.Windows.Forms.MessageBox]::Show($owner, $body, $title, [System.Windows.Forms.MessageBoxButtons]::YesNo, [System.Windows.Forms.MessageBoxIcon]::Warning, [System.Windows.Forms.MessageBoxDefaultButton]::Button2)',
    '  $owner.Close()',
    "  if ($r -eq [System.Windows.Forms.DialogResult]::Yes) { [Console]::Out.Write('YES') } else { [Console]::Out.Write('NO') }",
    '  exit 0',
    '} catch {',
    "  [Console]::Out.Write('ERROR')",
    '  exit 1',
    '}',
    ''
  ].join('\n');
}

async function askConfirmation(commandText, shell, elevated) {
  const body = [
    'LM Studio wants to run this CRITICAL command.',
    '',
    'Shell: ' + shell,
    'Elevated: ' + (elevated ? 'yes (UAC prompt follows)' : 'no (current user)'),
    '',
    'Command:',
    commandText,
    '',
    'This can change system settings, services, files, or data. Run it?'
  ].join('\n');

  const dir = makeRunDir();
  try {
    const file = path.join(dir, 'confirm.ps1');
    writePs1(file, buildDialogScript(CONFIRM_TITLE, body));
    const res = await runProcess(
      PS_EXE,
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
      { timeoutMs: 0, windowsHide: true }
    );
    if (res.spawnError) return false;
    const out = String(res.stdout || '').trim();
    return out === 'YES' || out.endsWith('\nYES') || out.endsWith('YES');
  } catch {
    return false;
  } finally {
    cleanupDir(dir);
  }
}

// ---------------------------------------------------------------------------
// Parameter validation helpers (convenience tools only, never run_command)
// ---------------------------------------------------------------------------
function strArg(value, name, { required = false, max = 500, defaultValue = '' } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new Error(`${name} is required.`);
    return defaultValue;
  }
  if (typeof value !== 'string') throw new Error(`${name} must be a string.`);
  const s = value.trim();
  if (required && !s) throw new Error(`${name} is required.`);
  if (s.length > max) throw new Error(`${name} is too long (max ${max} characters).`);
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s) || s.includes('\n') || s.includes('\r')) {
    throw new Error(`${name} must not contain control characters or newlines.`);
  }
  return s;
}

function intArg(value, defaultValue, min, max) {
  if (value === undefined || value === null || value === '') return defaultValue;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected a number, got: ${String(value).slice(0, 40)}`);
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function boolArg(value, name, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    if (s === 'true') return true;
    if (s === 'false') return false;
  }
  throw new Error(`${name} must be true or false.`);
}

function statusArg(value) {
  if (value === undefined || value === null || String(value).trim() === '') return 'running';
  const s = String(value).trim().toLowerCase();
  if (!['running', 'stopped', 'all'].includes(s)) {
    throw new Error("status must be 'running', 'stopped', or 'all'.");
  }
  return s;
}

// ---------------------------------------------------------------------------
// Read-only tool scripts
// ---------------------------------------------------------------------------
const SCRIPT_SYSTEM_INFO = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$os = Get-CimInstance Win32_OperatingSystem
$cs = Get-CimInstance Win32_ComputerSystem
$cpus = @(Get-CimInstance Win32_Processor)
if (-not $os) { Write-Output 'System info not available: could not query Win32_OperatingSystem.'; exit 0 }
$boot = $os.LastBootUpTime
$uptime = (Get-Date) - $boot
Write-Output ("OS: {0} {1} (Build {2})" -f $os.Caption.Trim(), $os.Version, $os.BuildNumber)
Write-Output ("Architecture: {0}" -f $os.OSArchitecture)
Write-Output ("Hostname: {0}" -f $env:COMPUTERNAME)
$user = $env:USERNAME
if ($env:USERDOMAIN) { $user = "$env:USERDOMAIN\$env:USERNAME" }
Write-Output ("Username: {0}" -f $user)
if ($boot) {
  Write-Output ("Last boot: {0}" -f $boot.ToString('yyyy-MM-dd HH:mm:ss'))
  Write-Output ("Uptime: {0}d {1}h {2}m" -f [math]::Floor($uptime.TotalDays), $uptime.Hours, $uptime.Minutes)
}
if ($cpus.Count -eq 0) { Write-Output 'CPU: not available' } else {
  foreach ($c in $cpus) { Write-Output ("CPU: {0} ({1} cores, {2} logical processors)" -f $c.Name.Trim(), $c.NumberOfCores, $c.NumberOfLogicalProcessors) }
}
$totalGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
$freeGB = [math]::Round($os.FreePhysicalMemory / 1MB, 1)
Write-Output ("RAM: {0} GB total, {1} GB free" -f $totalGB, $freeGB)
$drives = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3')
if ($drives.Count -eq 0) { Write-Output 'Drives: none found' } else {
  foreach ($d in $drives) { Write-Output ("Drive {0} {1} GB total, {2} GB free ({3})" -f $d.DeviceID, [math]::Round($d.Size / 1GB, 1), [math]::Round($d.FreeSpace / 1GB, 1), $d.FileSystem) }
}
$gpus = @(Get-CimInstance Win32_VideoController | Where-Object { $_.Name })
if ($gpus.Count -eq 0) { Write-Output 'GPU: not detected' } else {
  foreach ($g in $gpus) { Write-Output ("GPU: {0}" -f $g.Name.Trim()) }
}
`;

const SCRIPT_DISK_HEALTH = String.raw`$ErrorActionPreference = 'SilentlyContinue'
function Format-GB([object]$value) { if ($null -eq $value) { return 'n/a' }; return ('{0:N1} GB' -f ([double]$value / 1GB)) }
$disks = @(Get-PhysicalDisk)
Write-Output 'Physical disks:'
if ($disks.Count -eq 0) {
  $legacy = @(Get-CimInstance Win32_DiskDrive)
  if ($legacy.Count -eq 0) { Write-Output '  Physical disk details not available.' } else {
    foreach ($d in $legacy) { Write-Output ("  {0} | Status: {1} | Size: {2}" -f $d.Model, $d.Status, (Format-GB $d.Size)) }
  }
} else {
  foreach ($d in $disks) { Write-Output ("  {0} | Media: {1} | Health: {2} | Status: {3} | Size: {4} | Bus: {5}" -f $d.FriendlyName, $d.MediaType, $d.HealthStatus, ($d.OperationalStatus -join ','), (Format-GB $d.Size), $d.BusType) }
}
Write-Output 'Volumes:'
$vols = @(Get-Volume)
if ($vols.Count -eq 0) { Write-Output '  Volume details not available.' } else {
  foreach ($v in ($vols | Where-Object { $_.DriveLetter } | Sort-Object DriveLetter)) {
    Write-Output ("  {0}: | Label: {1} | FS: {2} | Health: {3} | Status: {4} | Size: {5} | Free: {6}" -f $v.DriveLetter, $v.FileSystemLabel, $v.FileSystem, $v.HealthStatus, $v.OperationalStatus, (Format-GB $v.Size), (Format-GB $v.SizeRemaining))
  }
  $noLetter = @($vols | Where-Object { -not $_.DriveLetter })
  if ($noLetter.Count -gt 0) { Write-Output ("  (Plus {0} volume(s) without drive letters, e.g. recovery/EFI partitions.)" -f $noLetter.Count) }
}
`;

const SCRIPT_LIST_PROCESSES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$n = [int]$env:WA_COUNT
$procs = @(Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First $n)
if ($procs.Count -eq 0) { Write-Output 'No processes returned.'; exit 0 }
Write-Output ("Top {0} processes by memory:" -f $procs.Count)
foreach ($p in $procs) { Write-Output ("{0,6}  {1,8:N0} MB  {2}" -f $p.Id, ($p.WorkingSet64 / 1MB), $p.ProcessName) }
`;

const SCRIPT_LIST_SERVICES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$flt = $env:WA_FILTER
$status = $env:WA_STATUS
$max = [int]$env:WA_MAX
$all = @(Get-Service | Sort-Object Name)
if ($status -ne 'all') { $all = @($all | Where-Object { $_.Status.ToString().ToLower() -eq $status }) }
if ($flt) { $all = @($all | Where-Object { $_.Name -like ("*" + $flt + "*") -or $_.DisplayName -like ("*" + $flt + "*") }) }
$total = $all.Count
$shown = @($all | Select-Object -First $max)
if ($shown.Count -eq 0) { Write-Output ("No services matched (status={0}, filter='{1}')." -f $status, $flt); exit 0 }
$modes = @{}
foreach ($s in @(Get-CimInstance Win32_Service | Where-Object { $_.Name })) { $modes[$s.Name.ToLower()] = $s.StartMode }
Write-Output ("Services (showing {0} of {1}; status={2}; filter='{3}'):" -f $shown.Count, $total, $status, $flt)
foreach ($s in $shown) {
  $mode = 'unknown'
  if ($modes.ContainsKey($s.Name.ToLower())) { $mode = $modes[$s.Name.ToLower()] }
  Write-Output ("{0,-36} {1,-8} {2}" -f $s.Name, $s.Status, $mode)
}
`;

const SCRIPT_EVENT_LOGS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$n = [int]$env:WA_COUNT
$events = @()
foreach ($log in @('System','Application')) {
  $events += @(Get-WinEvent -FilterHashtable @{LogName=$log; Level=1,2} -MaxEvents $n -ErrorAction SilentlyContinue)
}
$events = @($events | Sort-Object TimeCreated -Descending | Select-Object -First $n)
if ($events.Count -eq 0) { Write-Output 'No Error/Critical events found in System or Application logs.'; exit 0 }
Write-Output ("Recent Error/Critical events (System + Application, last {0}):" -f $events.Count)
foreach ($e in $events) {
  $lvl = 'Error'
  if ($e.Level -eq 1) { $lvl = 'Critical' }
  $msg = '(no message text)'
  if ($e.Message) {
    $msg = ($e.Message -replace '\s+', ' ').Trim()
    if ($msg.Length -gt 160) { $msg = $msg.Substring(0, 160) + '...' }
  }
  Write-Output ("{0} | {1} | {2} | {3} | ID {4}" -f $e.TimeCreated.ToString('yyyy-MM-dd HH:mm:ss'), $lvl, $e.LogName, $e.ProviderName, $e.Id)
  Write-Output ("  {0}" -f $msg)
}
`;

const SCRIPT_NETWORK_INFO = String.raw`$ErrorActionPreference = 'SilentlyContinue'
Write-Output 'Active network adapters:'
$adapters = @(Get-NetAdapter | Where-Object { $_.Status -eq 'Up' })
$activeCount = 0
foreach ($a in $adapters) {
  $cfg = Get-NetIPConfiguration -InterfaceIndex $a.ifIndex -ErrorAction SilentlyContinue
  if (-not $cfg) { continue }
  $activeCount++
  Write-Output ("- {0}: {1} | Status: {2} | Link: {3}" -f $a.Name, $a.InterfaceDescription, $a.Status, $a.LinkSpeed)
  $v4 = @($cfg.IPv4Address | ForEach-Object { $_.IPAddress })
  $v6 = @($cfg.IPv6Address | ForEach-Object { $_.IPAddress } | Where-Object { $_ -notlike 'fe80*' })
  $ipv4Text = 'none'
  if ($v4.Count -gt 0) { $ipv4Text = $v4 -join ', ' }
  Write-Output ("  IPv4: {0}" -f $ipv4Text)
  if ($v6.Count -gt 0) { Write-Output ("  IPv6: {0}" -f ($v6 -join ', ')) }
  $gw = @($cfg.IPv4DefaultGateway | Where-Object { $_.NextHop } | ForEach-Object { $_.NextHop })
  $gwText = 'none'
  if ($gw.Count -gt 0) { $gwText = $gw -join ', ' }
  Write-Output ("  Gateway: {0}" -f $gwText)
  $dns = @($cfg.DNSServer | Where-Object { $_.AddressFamily -eq 2 } | ForEach-Object { $_.ServerAddresses } | Select-Object -Unique)
  $dnsText = 'none'
  if ($dns.Count -gt 0) { $dnsText = $dns -join ', ' }
  Write-Output ("  DNS: {0}" -f $dnsText)
  $dhcpOn = @($cfg.NetIPv4Interface | Where-Object { "$($_.Dhcp)" -eq 'Enabled' }).Count -gt 0
  $dhcpText = 'Disabled/Static'
  if ($dhcpOn) { $dhcpText = 'Enabled' }
  Write-Output ("  DHCP: {0}" -f $dhcpText)
}
if ($activeCount -eq 0) { Write-Output '  No active adapters found via Get-NetAdapter/Get-NetIPConfiguration.' }
Write-Output 'Listening TCP ports:'
$listenersRaw = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Sort-Object LocalPort, LocalAddress)
$listeners = @($listenersRaw | Group-Object { "$($_.LocalPort)|$($_.OwningProcess)" } | ForEach-Object { $_.Group[0] } | Sort-Object LocalPort, LocalAddress)
if ($listeners.Count -eq 0) { Write-Output '  No listening TCP ports returned.'; exit 0 }
$procNames = @{}
foreach ($p in @(Get-Process -ErrorAction SilentlyContinue)) { $procNames[[int]$p.Id] = $p.ProcessName }
$shown = @($listeners | Select-Object -First 30)
foreach ($l in $shown) {
  $addr = $l.LocalAddress
  if ($addr -eq '::' -or $addr -eq '0.0.0.0') { $addr = '*' }
  $pidVal = [int]$l.OwningProcess
  $pname = 'unknown'
  if ($procNames.ContainsKey($pidVal)) { $pname = $procNames[$pidVal] }
  Write-Output ("  {0}:{1}  PID {2}  {3}" -f $addr, $l.LocalPort, $pidVal, $pname)
}
Write-Output ("  (showing {0} of {1} listening TCP sockets)" -f $shown.Count, $listeners.Count)
`;

const SCRIPT_FIREWALL_RULES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$flt = $env:WA_FILTER
$fltLower = $flt.ToLower()
$lines = New-Object System.Collections.ArrayList
$psOk = $false
$psErr = ''
try {
  $rules = @(Get-NetFirewallRule -ErrorAction Stop)
  $psOk = $true
} catch {
  $psErr = $_.Exception.Message
  $rules = @()
}
if ($psOk) {
  $matched = @($rules | Where-Object { (-not $flt) -or ($_.DisplayName -like ("*" + $flt + "*")) -or ($_.Name -like ("*" + $flt + "*")) } | Sort-Object DisplayName, Direction)
  $total = $matched.Count
  $shown = @($matched | Select-Object -First 50)
  if ($shown.Count -eq 0) { Write-Output ("No firewall rules matched filter '{0}' (total rules: {1})." -f $flt, $rules.Count); exit 0 }
  Write-Output ("Firewall rules (showing {0} of {1}; filter='{2}'):" -f $shown.Count, $total, $flt)
  foreach ($r in $shown) {
    $portText = 'any'
    $pf = $null
    try { $pf = $r | Get-NetFirewallPortFilter -ErrorAction Stop } catch { $pf = $null }
    if ($pf) {
      $proto = [string]$pf.Protocol
      if (-not $proto -or $proto -eq 'Any') { $proto = 'any' }
      $lps = @($pf.LocalPort | Where-Object { $_ -and $_ -ne 'Any' })
      if ($lps.Count -gt 0) { $portText = ("{0} {1}" -f $proto, ($lps -join ',')) } else { $portText = ("{0} any" -f $proto) }
    }
    $onOff = 'Off'
    if ("$($r.Enabled)" -eq 'True') { $onOff = 'On' }
    $dn = [string]$r.DisplayName
    if ($dn.Length -gt 55) { $dn = $dn.Substring(0, 55) + '...' }
    Write-Output ("{0} | {1} | {2} | {3} | {4}" -f $dn, $r.Direction, $r.Action, $onOff, $portText)
  }
  exit 0
}
$raw = [string](& netsh.exe advfirewall firewall show rule name=all 2>$null | Out-String)
if (-not $raw -or $raw.Trim().Length -lt 20) {
  $reason = $psErr
  if (-not $reason) { $reason = 'access denied or netsh unavailable' }
  Write-Output ("Firewall rules not available: {0}. Run as administrator to query firewall rules." -f $reason)
  exit 0
}
$blocks = [regex]::Split($raw, '(?m)^(?=Rule Name:)')
foreach ($b in $blocks) {
  if ($b -notmatch '(?m)^Rule Name:\s*(.+)$') { continue }
  $name = $Matches[1].Trim()
  if ($flt -and ($name.ToLower().IndexOf($fltLower) -lt 0)) { continue }
  $enabled = ''
  if ($b -match '(?m)^Enabled:\s*(.+)$') { $enabled = $Matches[1].Trim() }
  $direction = ''
  if ($b -match '(?m)^Direction:\s*(.+)$') { $direction = $Matches[1].Trim() }
  $action = ''
  if ($b -match '(?m)^Action:\s*(.+)$') { $action = $Matches[1].Trim() }
  $proto = 'Any'
  if ($b -match '(?m)^Protocol:\s*(.+)$') { $proto = $Matches[1].Trim() }
  $port = 'Any'
  if ($b -match '(?m)^LocalPort:\s*(.+)$') { $port = $Matches[1].Trim() }
  if (-not $port -or $port -eq 'Any') { $portText = ("{0} any" -f $proto) } else { $portText = ("{0} {1}" -f $proto, $port) }
  $dn = $name
  if ($dn.Length -gt 55) { $dn = $dn.Substring(0, 55) + '...' }
  [void]$lines.Add(("{0} | {1} | {2} | {3} | {4}" -f $dn, $direction, $action, $enabled, $portText))
}
if ($lines.Count -eq 0) {
  if ($flt) { Write-Output ("No firewall rules matched filter '{0}'." -f $flt) }
  else { Write-Output ("Firewall rules not available: could not parse firewall rule data ({0})." -f $psErr) }
  exit 0
}
$total = $lines.Count
$shown = @($lines | Select-Object -First 50)
Write-Output ("Firewall rules (showing {0} of {1}; filter='{2}'; source=netsh):" -f $shown.Count, $total, $flt)
foreach ($line in $shown) { Write-Output $line }
`;

const SCRIPT_INSTALLED_APPS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$paths = @(
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$apps = @()
foreach ($p in $paths) {
  $items = @(Get-ItemProperty -Path $p -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and -not $_.SystemComponent -and -not $_.ParentKeyName })
  foreach ($item in $items) {
    $ver = ''
    if ($item.DisplayVersion) { $ver = ([string]$item.DisplayVersion).Trim() }
    $apps += [pscustomobject]@{ Name = ([string]$item.DisplayName).Trim(); Version = $ver }
  }
}
$apps = @($apps | Sort-Object Name, Version -Unique)
if ($apps.Count -eq 0) { Write-Output 'No installed programs found in the registry uninstall keys.'; exit 0 }
$shown = @($apps | Select-Object -First 80)
Write-Output ("Installed apps (showing {0} of {1} from registry uninstall keys):" -f $shown.Count, $apps.Count)
foreach ($a in $shown) {
  if ($a.Version) { Write-Output ("{0} | {1}" -f $a.Name, $a.Version) } else { Write-Output $a.Name }
}
`;

const SCRIPT_HOTFIXES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$all = @(Get-HotFix)
if ($all.Count -eq 0) { Write-Output 'No hotfixes returned by Get-HotFix.'; exit 0 }
$sorted = @($all | Sort-Object @{ Expression = { if ($_.InstalledOn) { $_.InstalledOn } else { [datetime]::MinValue } }; Descending = $true }, HotFixID)
$shown = @($sorted | Select-Object -First 30)
Write-Output ("Installed updates/hotfixes (showing {0} of {1}):" -f $shown.Count, $all.Count)
foreach ($h in $shown) {
  $date = 'unknown date'
  if ($h.InstalledOn) { $date = $h.InstalledOn.ToString('yyyy-MM-dd') }
  $by = ''
  if ($h.InstalledBy) { $by = (" | by {0}" -f $h.InstalledBy) }
  Write-Output ("{0} | {1} | {2}{3}" -f $date, $h.HotFixID, $h.Description, $by)
}
`;

const SCRIPT_STARTUP_ITEMS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$found = 0
Write-Output 'Registry startup entries (Run/RunOnce):'
$keys = @(
  @{ Path = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'; Label = 'HKLM Run' },
  @{ Path = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; Label = 'HKLM Run (32-bit)' },
  @{ Path = 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'; Label = 'HKCU Run' },
  @{ Path = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce'; Label = 'HKLM RunOnce' },
  @{ Path = 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce'; Label = 'HKCU RunOnce' }
)
$anyReg = $false
foreach ($k in $keys) {
  if (-not (Test-Path -LiteralPath $k.Path)) { continue }
  $item = Get-ItemProperty -LiteralPath $k.Path -ErrorAction SilentlyContinue
  if (-not $item) { continue }
  foreach ($prop in $item.PSObject.Properties) {
    if ($prop.Name -like 'PS*') { continue }
    $anyReg = $true
    $found++
    $val = [string]$prop.Value
    if ($val.Length -gt 140) { $val = $val.Substring(0, 140) + '...' }
    Write-Output ("  [{0}] {1} = {2}" -f $k.Label, $prop.Name, $val)
  }
}
if (-not $anyReg) { Write-Output '  (none)' }
Write-Output 'Startup folder shortcuts:'
$folders = @(
  @{ Path = [Environment]::GetFolderPath('Startup'); Label = 'User Startup' },
  @{ Path = [Environment]::GetFolderPath('CommonStartup'); Label = 'All Users Startup' }
)
$anyFolder = $false
foreach ($f in $folders) {
  if (-not $f.Path -or -not (Test-Path -LiteralPath $f.Path)) { continue }
  foreach ($it in @(Get-ChildItem -LiteralPath $f.Path -Force -ErrorAction SilentlyContinue)) {
    if ($it.Name -ieq 'desktop.ini') { continue }
    $anyFolder = $true
    $found++
    Write-Output ("  [{0}] {1}" -f $f.Label, $it.Name)
  }
}
if (-not $anyFolder) { Write-Output '  (none)' }
Write-Output ("Total startup items listed: {0}" -f $found)
`;

const SCRIPT_SCHEDULED_TASKS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$all = @(Get-ScheduledTask)
if ($all.Count -eq 0) { Write-Output 'No scheduled tasks returned (Task Scheduler may be unavailable or access denied).'; exit 0 }
$ordered = @($all | Sort-Object @{ Expression = { if ($_.TaskPath -like '\Microsoft\*') { 1 } else { 0 } } }, TaskPath, TaskName)
$shown = @($ordered | Select-Object -First 40)
Write-Output ("Scheduled tasks (showing {0} of {1}; non-Microsoft first):" -f $shown.Count, $all.Count)
foreach ($t in $shown) {
  $info = $null
  try { $info = Get-ScheduledTaskInfo -TaskName $t.TaskName -TaskPath $t.TaskPath -ErrorAction SilentlyContinue } catch { $info = $null }
  $last = 'never'
  $result = 'n/a'
  if ($info) {
    if ($info.LastRunTime -and $info.LastRunTime.Year -gt 1999) { $last = $info.LastRunTime.ToString('yyyy-MM-dd HH:mm') }
    $result = [string]$info.LastTaskResult
    if ($info.LastTaskResult -eq 267011) { $result = '267011 (never run)' }
  }
  $path = $t.TaskPath + $t.TaskName
  if ($path.Length -gt 68) { $path = $path.Substring(0, 68) + '...' }
  Write-Output ("{0} | {1} | LastRun: {2} | Result: {3}" -f $path, $t.State, $last, $result)
}
`;

const SCRIPT_SEARCH_FILES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$root = $env:WA_PATH
$pattern = $env:WA_PATTERN
if (-not (Test-Path -LiteralPath $root -PathType Container)) {
  if (Test-Path -LiteralPath $root -PathType Leaf) { Write-Output ("Path is a file, not a folder: {0}" -f $root) }
  else { Write-Output ("Path not found or not accessible: {0}" -f $root) }
  exit 0
}
$rootItem = Get-Item -LiteralPath $root -Force
$results = New-Object System.Collections.ArrayList
$queue = New-Object System.Collections.Queue
$queue.Enqueue(@{ Path = $rootItem.FullName; Depth = 0 })
while ($queue.Count -gt 0 -and $results.Count -lt 30) {
  $cur = $queue.Dequeue()
  foreach ($f in @(Get-ChildItem -LiteralPath $cur.Path -File -Force -ErrorAction SilentlyContinue)) {
    if ($f.Name -like $pattern) {
      [void]$results.Add($f)
      if ($results.Count -ge 30) { break }
    }
  }
  if ($results.Count -ge 30) { break }
  if ($cur.Depth -lt 2) {
    foreach ($d in @(Get-ChildItem -LiteralPath $cur.Path -Directory -Force -ErrorAction SilentlyContinue)) {
      $queue.Enqueue(@{ Path = $d.FullName; Depth = $cur.Depth + 1 })
    }
  }
}
if ($results.Count -eq 0) { Write-Output ("No files matching '{0}' found under {1} (max depth 2)." -f $pattern, $rootItem.FullName); exit 0 }
$limitHit = $results.Count -ge 30
$foundText = "found {0}" -f $results.Count
if ($limitHit) { $foundText = 'found at least 30; limit reached' }
Write-Output ("Files matching '{0}' under {1} (max depth 2, max 30; {2}):" -f $pattern, $rootItem.FullName, $foundText)
foreach ($f in $results) {
  $rel = $f.FullName
  if ($rel.StartsWith($rootItem.FullName, [System.StringComparison]::OrdinalIgnoreCase)) {
    $rel = $rel.Substring($rootItem.FullName.Length).TrimStart('\')
  }
  Write-Output ("{0} | {1:N1} KB | {2}" -f $rel, ($f.Length / 1KB), $f.LastWriteTime.ToString('yyyy-MM-dd HH:mm'))
}
`;

const SCRIPT_READ_FILE = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$p = $env:WA_PATH
if (-not (Test-Path -LiteralPath $p)) { Write-Output ("File not found: {0}" -f $p); exit 0 }
$item = Get-Item -LiteralPath $p -Force
if ($item.PSIsContainer) { Write-Output ("Path is a folder, not a file: {0}" -f $item.FullName); exit 0 }
$lines = New-Object System.Collections.ArrayList
$reader = $null
try {
  $reader = New-Object System.IO.StreamReader($item.FullName, (New-Object System.Text.UTF8Encoding($false)), $true)
  while ($lines.Count -lt 201) {
    $line = $reader.ReadLine()
    if ($null -eq $line) { break }
    [void]$lines.Add($line)
  }
} catch {
  Write-Output ("Could not read file: {0}" -f $_.Exception.Message)
  exit 0
} finally {
  if ($reader) { $reader.Dispose() }
}
if ($lines.Count -eq 0) { Write-Output ("File is empty: {0} ({1} bytes)" -f $item.FullName, $item.Length); exit 0 }
$truncated = $false
if ($lines.Count -gt 200) {
  $truncated = $true
  $lines.RemoveAt(200)
}
Write-Output ("File: {0} ({1} bytes; {2} line(s) shown{3})" -f $item.FullName, $item.Length, $lines.Count, $(if ($truncated) { '; truncated at 200 lines' } else { '' }))
Write-Output '---'
foreach ($l in $lines) { Write-Output $l }
`;

const SCRIPT_RESTORE_POINTS = String.raw`$ErrorActionPreference = 'Stop'
try {
  $pts = @(Get-ComputerRestorePoint -ErrorAction Stop)
} catch {
  Write-Output ("Restore points not available: {0}. System Protection may be disabled or this requires an elevated PowerShell." -f $_.Exception.Message.Trim())
  exit 0
}
if ($pts.Count -eq 0) { Write-Output 'No System Restore points found (System Protection may be disabled or no points have been created).'; exit 0 }
$rows = @()
foreach ($p in $pts) {
  $when = $null
  try { $when = [System.Management.ManagementDateTimeConverter]::ToDateTime([string]$p.CreationTime) } catch { $when = $null }
  $rows += [pscustomobject]@{ When = $when; Seq = $p.SequenceNumber; Desc = $p.Description; Type = $p.EventType }
}
Write-Output ("System Restore points ({0}):" -f $rows.Count)
foreach ($r in ($rows | Sort-Object When -Descending)) {
  $w = 'unknown date'
  if ($r.When) { $w = $r.When.ToString('yyyy-MM-dd HH:mm') }
  Write-Output ("{0} | Seq {1} | {2} | EventType {3}" -f $w, $r.Seq, $r.Desc, $r.Type)
}
`;

const SCRIPT_RECENT_CHANGES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$cutoff = (Get-Date).Date.AddDays(-14)
$paths = @(
  'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$apps = @()
foreach ($p in $paths) {
  $items = @(Get-ItemProperty -Path $p -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.InstallDate })
  foreach ($item in $items) {
    $raw = ([string]$item.InstallDate).Trim()
    $dt = [datetime]::MinValue
    $ok = $false
    if ($raw -match '^\d{8}$') {
      try { $dt = [datetime]::ParseExact($raw, 'yyyyMMdd', [System.Globalization.CultureInfo]::InvariantCulture); $ok = $true } catch { $ok = $false }
    } else {
      try { $dt = [datetime]::Parse($raw, [System.Globalization.CultureInfo]::InvariantCulture); $ok = $true } catch { $ok = $false }
    }
    if ($ok -and $dt -ge $cutoff) {
      $ver = ''
      if ($item.DisplayVersion) { $ver = ([string]$item.DisplayVersion).Trim() }
      $apps += [pscustomobject]@{ Date = $dt; Name = ([string]$item.DisplayName).Trim(); Version = $ver }
    }
  }
}
$apps = @($apps | Sort-Object Date, Name, Version -Unique)
Write-Output ("Apps installed/modified in the last 14 days (registry InstallDate; since {0:yyyy-MM-dd}):" -f $cutoff)
if ($apps.Count -eq 0) { Write-Output '  None recorded.' } else {
  foreach ($a in @($apps | Sort-Object Date -Descending | Select-Object -First 40)) {
    $line = "  {0:yyyy-MM-dd} | {1}" -f $a.Date, $a.Name
    if ($a.Version) { $line = $line + " | " + $a.Version }
    Write-Output $line
  }
  if ($apps.Count -gt 40) { Write-Output ("  ... and {0} more." -f ($apps.Count - 40)) }
}
Write-Output 'Recently installed updates (Get-HotFix, last 14 days):'
$hot = @(Get-HotFix | Where-Object { $_.InstalledOn -and $_.InstalledOn -ge $cutoff } | Sort-Object InstalledOn -Descending)
if ($hot.Count -eq 0) { Write-Output '  None recorded.' } else {
  foreach ($h in @($hot | Select-Object -First 20)) { Write-Output ("  {0:yyyy-MM-dd} | {1} | {2}" -f $h.InstalledOn, $h.HotFixID, $h.Description) }
}
`;

const SCRIPT_PROBLEM_DEVICES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$devs = @(Get-PnpDevice | Where-Object { $_.Status -eq 'Error' -or $_.Status -eq 'Unknown' })
if ($devs.Count -eq 0) { Write-Output 'No problem devices found (no PnP devices with status Error or Unknown).'; exit 0 }
$sorted = @($devs | Sort-Object @{ Expression = { if ($_.Status -eq 'Error') { 0 } else { 1 } } }, Class, FriendlyName)
$shown = @($sorted | Select-Object -First 40)
Write-Output ("Problem devices with status Error/Unknown (showing {0} of {1}; Error first):" -f $shown.Count, $devs.Count)
foreach ($d in $shown) {
  $fn = $d.FriendlyName
  if (-not $fn) { $fn = $d.Name }
  if (-not $fn) { $fn = '(no friendly name)' }
  Write-Output ("{0} | {1} | {2} | {3}" -f $d.Status, $d.Class, $fn, $d.InstanceId)
}
if ($devs.Count -gt $shown.Count) { Write-Output ("({0} more not shown.)" -f ($devs.Count - $shown.Count)) }
`;

const SCRIPT_DEFENDER_STATUS = String.raw`$ErrorActionPreference = 'Stop'
try {
  $s = Get-MpComputerStatus -ErrorAction Stop
} catch {
  Write-Output ("Defender status not available: {0}. Windows Defender may be disabled, replaced by another antivirus, or access was denied." -f $_.Exception.Message.Trim())
  exit 0
}
function Show-Val($v) { if ($null -eq $v -or "$v" -eq '') { return 'unknown' }; return $v }
Write-Output 'Microsoft Defender status:'
Write-Output ("Antivirus enabled: {0}" -f (Show-Val $s.AntivirusEnabled))
Write-Output ("Real-time protection enabled: {0}" -f (Show-Val $s.RealTimeProtectionEnabled))
Write-Output ("Behavior monitoring enabled: {0}" -f (Show-Val $s.BehaviorMonitorEnabled))
Write-Output ("Antispyware enabled: {0}" -f (Show-Val $s.AntispywareEnabled))
Write-Output ("Tamper protection enabled: {0}" -f (Show-Val $s.IsTamperProtected))
Write-Output ("Signature version: {0} | Signature age: {1} day(s)" -f (Show-Val $s.AntivirusSignatureVersion), (Show-Val $s.AntivirusSignatureAge))
$lastUpdated = 'unknown'
if ($s.AntivirusSignatureLastUpdated) { $lastUpdated = $s.AntivirusSignatureLastUpdated.ToString('yyyy-MM-dd HH:mm') }
Write-Output ("Signatures last updated: {0}" -f $lastUpdated)
$quick = 'never'
if ($s.QuickScanEndTime -and $s.QuickScanEndTime.Year -gt 1999) { $quick = $s.QuickScanEndTime.ToString('yyyy-MM-dd HH:mm') }
$full = 'never'
if ($s.FullScanEndTime -and $s.FullScanEndTime.Year -gt 1999) { $full = $s.FullScanEndTime.ToString('yyyy-MM-dd HH:mm') }
Write-Output ("Last quick scan: {0} | Last full scan: {1}" -f $quick, $full)
`;

const SCRIPT_BITLOCKER_STATUS = String.raw`$ErrorActionPreference = 'Stop'
try {
  $vols = @(Get-BitLockerVolume -ErrorAction Stop)
} catch {
  Write-Output ("BitLocker status not available: {0}. Requires an elevated PowerShell, the BitLocker module, or a BitLocker-capable Windows edition." -f $_.Exception.Message.Trim())
  exit 0
}
if ($vols.Count -eq 0) { Write-Output 'No BitLocker volumes returned.'; exit 0 }
Write-Output ("BitLocker volumes ({0}):" -f $vols.Count)
foreach ($v in $vols) {
  $pct = 'n/a'
  if ($null -ne $v.EncryptionPercentage) { $pct = ('{0:N1}%' -f [double]$v.EncryptionPercentage) }
  Write-Output ("{0} | Protection: {1} | Status: {2} | Encryption: {3} | Method: {4} | Lock: {5}" -f $v.MountPoint, $v.ProtectionStatus, $v.VolumeStatus, $pct, $v.EncryptionMethod, $v.LockStatus)
}
`;

const SCRIPT_PRINTERS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$svc = Get-Service -Name Spooler -ErrorAction SilentlyContinue
if ($svc -and $svc.Status -ne 'Running') {
  Write-Output ("Print Spooler service is {0}. Printer list not available until the spooler is running." -f $svc.Status)
  exit 0
}
$printers = @(Get-Printer)
if ($printers.Count -eq 0) { Write-Output 'No printers found (or printer information is not available).'; exit 0 }
Write-Output ("Printers ({0}):" -f $printers.Count)
foreach ($p in @($printers | Sort-Object Name)) {
  $jobs = @()
  try { $jobs = @(Get-PrintJob -PrinterName $p.Name -ErrorAction Stop) } catch { $jobs = @() }
  Write-Output ("{0} | Status: {1} | Port: {2} | Shared: {3} | Jobs: {4}" -f $p.Name, $p.PrinterStatus, $p.PortName, $p.Shared, $jobs.Count)
  foreach ($j in @($jobs | Select-Object -First 3)) { Write-Output ("    Job {0}: {1} [{2}]" -f $j.ID, $j.DocumentName, $j.JobStatus) }
  if ($jobs.Count -gt 3) { Write-Output ("    ... and {0} more job(s)" -f ($jobs.Count - 3)) }
}
`;

const SCRIPT_AUDIO_DEVICES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
Write-Output 'Sound devices (Win32_SoundDevice):'
$sd = @(Get-CimInstance Win32_SoundDevice | Where-Object { $_.Name })
if ($sd.Count -eq 0) { Write-Output '  None found.' } else {
  foreach ($s in $sd) { Write-Output ("  {0} | Status: {1} | Manufacturer: {2}" -f $s.Name.Trim(), $s.Status, $s.Manufacturer) }
}
Write-Output 'PnP audio devices (AudioEndpoint / MEDIA / Sound):'
$pnp = @(Get-PnpDevice | Where-Object { $_.Class -eq 'AudioEndpoint' -or $_.Class -eq 'MEDIA' -or $_.Class -eq 'Sound' })
if ($pnp.Count -eq 0) { Write-Output '  None found.' } else {
  foreach ($d in @($pnp | Sort-Object Class, FriendlyName)) {
    $fn = $d.FriendlyName
    if (-not $fn) { $fn = $d.Name }
    Write-Output ("  {0} | {1} | {2}" -f $d.Status, $d.Class, $fn)
  }
}
`;

const SCRIPT_WIFI_PROFILES = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$profilesRaw = [string](& netsh.exe wlan show profiles 2>$null | Out-String)
$profiles = @()
foreach ($line in ($profilesRaw -split '\r?\n')) {
  if ($line -match 'All User Profile\s*:\s*(.+?)\s*$') { $profiles += $Matches[1].Trim() }
}
$profiles = @($profiles | Select-Object -Unique)
if ($profiles.Count -gt 0) {
  Write-Output ("Saved Wi-Fi profiles ({0}):" -f $profiles.Count)
  foreach ($p in $profiles) {
    Write-Output ("- {0}" -f $p)
    $detail = [string](& netsh.exe wlan show profile "name=$p" key=clear 2>$null | Out-String)
    $keyContent = ''
    if ($detail -match '(?im)^\s*Key Content\s*:\s*(.*?)\s*$') { $keyContent = $Matches[1].Trim() }
    if ($keyContent) { Write-Output ("  Password: {0}" -f $keyContent) }
    else { Write-Output '  Password: not available (Administrator/elevated rights may be required)' }
  }
} else {
  $trim = $profilesRaw.Trim()
  if ($trim) { Write-Output 'Saved Wi-Fi profiles (raw netsh output):'; Write-Output $trim }
  else { Write-Output 'Saved Wi-Fi profiles not available: netsh wlan returned no data (WLAN service may be stopped or no Wi-Fi adapter present).' }
}
Write-Output 'Current Wi-Fi connection:'
$ifaceRaw = [string](& netsh.exe wlan show interfaces 2>$null | Out-String)
$iface = @()
foreach ($line in ($ifaceRaw -split '\r?\n')) {
  if ($line -match '^\s*(Name|Description|State|SSID|BSSID|Network type|Radio type|Authentication|Cipher|Channel|Receive rate \(Mbps\)|Transmit rate \(Mbps\)|Signal|Profile)\s*:\s*(.*?)\s*$') {
    $iface += ("  {0}: {1}" -f $Matches[1], $Matches[2])
  }
}
if ($iface.Count -gt 0) { Write-Output $iface } else {
  $trim = $ifaceRaw.Trim()
  if ($trim) { Write-Output $trim } else { Write-Output '  Not available (netsh wlan returned no interface data).' }
}
`;

const SCRIPT_PROXY_SETTINGS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
$p = Get-ItemProperty -Path $key -ErrorAction SilentlyContinue
Write-Output 'WinINET (current user) proxy settings:'
if ($p) {
  $show = @(
    @{ N = 'ProxyEnable'; V = $p.ProxyEnable },
    @{ N = 'ProxyServer'; V = $p.ProxyServer },
    @{ N = 'ProxyOverride'; V = $p.ProxyOverride },
    @{ N = 'AutoConfigURL'; V = $p.AutoConfigURL },
    @{ N = 'AutoDetect'; V = $p.AutoDetect }
  )
  foreach ($row in $show) {
    $val = $row.V
    if ($null -eq $val -or "$val" -eq '') { $val = '(not set)' }
    Write-Output ("  {0}: {1}" -f $row.N, $val)
  }
  if ($p.ProxyEnable -eq 1 -and $p.ProxyServer) { Write-Output ("  Active manual proxy: {0}" -f $p.ProxyServer) }
  elseif ($p.AutoConfigURL) { Write-Output ("  Active PAC URL: {0}" -f $p.AutoConfigURL) }
  else { Write-Output '  No active user proxy configured.' }
} else { Write-Output '  Could not read Internet Settings registry key.' }
Write-Output 'WinHTTP proxy (netsh winhttp show proxy):'
$out = [string](& netsh.exe winhttp show proxy 2>$null | Out-String)
$lines = @()
foreach ($line in ($out -split '\r?\n')) { if ($line.Trim().Length -gt 0) { $lines += ('  ' + $line.TrimEnd()) } }
if ($lines.Count -gt 0) { Write-Output $lines } else { Write-Output '  Not available (netsh winhttp returned no data).' }
$foundEnv = $false
foreach ($n in @('HTTP_PROXY','HTTPS_PROXY','NO_PROXY','ALL_PROXY')) {
  $v = [Environment]::GetEnvironmentVariable($n)
  if ($v) {
    if (-not $foundEnv) { Write-Output 'Proxy environment variables:'; $foundEnv = $true }
    Write-Output ("  {0}={1}" -f $n, $v)
  }
}
`;

const SCRIPT_HOSTS_FILE = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$hostsPath = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
if (-not (Test-Path -LiteralPath $hostsPath)) { Write-Output ("Hosts file not found: {0}" -f $hostsPath); exit 0 }
$lines = New-Object System.Collections.ArrayList
$reader = $null
try {
  $reader = New-Object System.IO.StreamReader($hostsPath, (New-Object System.Text.UTF8Encoding($false)), $true)
  while ($lines.Count -lt 80) {
    $line = $reader.ReadLine()
    if ($null -eq $line) { break }
    [void]$lines.Add($line)
  }
} catch {
  Write-Output ("Hosts file not available: {0}" -f $_.Exception.Message)
  exit 0
} finally {
  if ($reader) { $reader.Dispose() }
}
$active = 0
foreach ($l in $lines) { $t = $l.Trim(); if ($t -and -not $t.StartsWith('#')) { $active++ } }
Write-Output ("Hosts file: {0} (first {1} line(s); active entries in shown lines: {2})" -f $hostsPath, $lines.Count, $active)
Write-Output '---'
foreach ($l in $lines) { Write-Output $l }
`;

const SCRIPT_MINIDUMPS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$sysRoot = $env:SystemRoot
$dumpDir = Join-Path $sysRoot 'Minidump'
$memDmp = Join-Path $sysRoot 'MEMORY.DMP'
$found = 0
$denied = $false
Write-Output 'Crash dumps:'
if (Test-Path -LiteralPath $dumpDir) {
  try {
    $files = @(Get-ChildItem -LiteralPath $dumpDir -File -ErrorAction Stop | Sort-Object LastWriteTime -Descending)
    foreach ($f in $files) {
      $found++
      Write-Output ("  {0} | {1:yyyy-MM-dd HH:mm} | {2:N1} MB | {3}" -f $f.Name, $f.LastWriteTime, ($f.Length / 1MB), $f.FullName)
    }
    if ($files.Count -eq 0) { Write-Output ("  No files in {0}." -f $dumpDir) }
  } catch {
    $denied = $true
    Write-Output ("  Minidump folder not readable: {0}" -f $_.Exception.Message)
  }
} else {
  Write-Output ("  Minidump folder not found: {0}" -f $dumpDir)
}
if (Test-Path -LiteralPath $memDmp) {
  $m = Get-Item -LiteralPath $memDmp -Force -ErrorAction SilentlyContinue
  if ($m) {
    $found++
    Write-Output ("  {0} | {1:yyyy-MM-dd HH:mm} | {2:N1} MB | {3}" -f $m.Name, $m.LastWriteTime, ($m.Length / 1MB), $m.FullName)
  }
}
if ($found -eq 0 -and -not $denied) { Write-Output 'No crash dumps found (no minidumps and no MEMORY.DMP).' }
elseif ($found -eq 0 -and $denied) { Write-Output 'No crash dumps could be listed (access to the Minidump folder was denied).' }
`;

const SCRIPT_SMART_STATUS = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$disks = @(Get-PhysicalDisk)
if ($disks.Count -eq 0) { Write-Output 'SMART/reliability status not available: no physical disks returned by Get-PhysicalDisk.'; exit 0 }
Write-Output ("Storage health / reliability ({0} physical disk(s)):" -f $disks.Count)
foreach ($d in $disks) {
  Write-Output ("Disk: {0} | Media: {1} | Health: {2} | Status: {3} | Size: {4:N1} GB" -f $d.FriendlyName, $d.MediaType, $d.HealthStatus, ($d.OperationalStatus -join ','), ($d.Size / 1GB))
  $c = $null
  try { $c = $d | Get-StorageReliabilityCounter -ErrorAction Stop } catch { $c = $null }
  if ($c) {
    $parts = @()
    if ($null -ne $c.Wear) { $parts += ("Wear: {0}%" -f $c.Wear) }
    if ($null -ne $c.Temperature) { $parts += ("Temp: {0} C" -f $c.Temperature) }
    if ($null -ne $c.PowerOnHours) { $parts += ("Power-on hours: {0}" -f $c.PowerOnHours) }
    if ($null -ne $c.ReadErrorsTotal) { $parts += ("Read errors: {0}" -f $c.ReadErrorsTotal) }
    if ($null -ne $c.ReadErrorsUncorrected) { $parts += ("Uncorrected read errors: {0}" -f $c.ReadErrorsUncorrected) }
    if ($null -ne $c.WriteErrorsTotal) { $parts += ("Write errors: {0}" -f $c.WriteErrorsTotal) }
    if ($null -ne $c.WriteErrorsUncorrected) { $parts += ("Uncorrected write errors: {0}" -f $c.WriteErrorsUncorrected) }
    if ($parts.Count -gt 0) { Write-Output ("  {0}" -f ($parts -join ' | ')) } else { Write-Output '  Reliability counters returned no values.' }
  } else {
    Write-Output '  SMART reliability counters not available (requires administrator rights or drive support).'
  }
}
`;

const SCRIPT_BATTERY_HEALTH = String.raw`$ErrorActionPreference = 'SilentlyContinue'
$bats = @(Get-CimInstance Win32_Battery)
if ($bats.Count -eq 0) { Write-Output 'No battery detected. Battery health report is not applicable (desktop or no battery reported).'; exit 0 }
$out = $env:WA_BATTERY_XML
$outDir = Split-Path -Parent $out
if ($outDir -and -not (Test-Path -LiteralPath $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }
& powercfg.exe /batteryreport /output $out /xml 2>$null | Out-Null
if (Test-Path -LiteralPath $out) {
  try {
    $xmlText = [System.IO.File]::ReadAllText($out)
    [xml]$xml = $xmlText
    $rb = @($xml.BatteryReport.Batteries.Battery)
    if ($rb.Count -eq 0) { Write-Output 'Battery present, but powercfg battery report contained no battery details.' }
    foreach ($b in $rb) {
      $name = ([string]$b.Manufacturer).Trim()
      if ($b.Id) { $name = ($name + ' ' + ([string]$b.Id)).Trim() }
      Write-Output ("Battery: {0} | Chemistry: {1}" -f $name, $b.Chemistry)
      $design = 0.0
      $full = 0.0
      [void][double]::TryParse([string]$b.DesignCapacity, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$design)
      [void][double]::TryParse([string]$b.FullChargeCapacity, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$full)
      if ($design -gt 0) {
        Write-Output ("  Design capacity: {0:N0} mWh | Full charge capacity: {1:N0} mWh | Health: {2:N1}% of design" -f $design, $full, (($full / $design) * 100))
      } else {
        Write-Output ("  Design capacity: {0} mWh | Full charge capacity: {1} mWh" -f $b.DesignCapacity, $b.FullChargeCapacity)
      }
      if ($null -ne $b.CycleCount -and "$($b.CycleCount)" -ne '') { Write-Output ("  Cycle count: {0}" -f $b.CycleCount) }
    }
  } catch {
    Write-Output ("Battery report generated but could not be parsed: {0}" -f $_.Exception.Message)
  }
  Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue
} else {
  Write-Output 'powercfg battery report not available; showing basic Win32_Battery data instead.'
}
$chargeBat = @($bats | Where-Object { $null -ne $_.EstimatedChargeRemaining } | Select-Object -First 1)
if ($chargeBat.Count -gt 0) { Write-Output ("Current charge: {0}%" -f $chargeBat[0].EstimatedChargeRemaining) }
$statusMap = @{ 1 = 'Discharging'; 2 = 'On AC'; 3 = 'Fully charged'; 4 = 'Low'; 5 = 'Critical'; 6 = 'Charging'; 7 = 'Charging (high)'; 8 = 'Charging (low)'; 9 = 'On AC'; 10 = 'Undefined'; 11 = 'Partially charged' }
foreach ($b in $bats) {
  $st = 'Unknown'
  $code = [int]$b.BatteryStatus
  if ($statusMap.ContainsKey($code)) { $st = $statusMap[$code] }
  Write-Output ("Battery {0}: status {1} ({2})" -f $b.Name, $b.BatteryStatus, $st)
}
`;

const SCRIPT_ENV_SUMMARY = String.raw`$ErrorActionPreference = 'SilentlyContinue'
Write-Output ("PowerShell version: {0} ({1} edition)" -f $PSVersionTable.PSVersion.ToString(), $PSVersionTable.PSEdition)
$proc = 'unknown'
try { $proc = [string](Get-ExecutionPolicy -Scope Process) } catch { $proc = 'unknown' }
$lm = 'unknown'
try { $lm = [string](Get-ExecutionPolicy -Scope LocalMachine) } catch { $lm = 'unknown' }
$cu = 'unknown'
try { $cu = [string](Get-ExecutionPolicy -Scope CurrentUser) } catch { $cu = 'unknown' }
$mp = 'unknown'
try { $mp = [string](Get-ExecutionPolicy -Scope MachinePolicy) } catch { $mp = 'unknown' }
$up = 'unknown'
try { $up = [string](Get-ExecutionPolicy -Scope UserPolicy) } catch { $up = 'unknown' }
Write-Output ("Execution policy: MachinePolicy={0} | UserPolicy={1} | LocalMachine={2} | CurrentUser={3} | Process={4} (tools always run with Bypass)" -f $mp, $up, $lm, $cu, $proc)
Write-Output ("User profile: {0}" -f $env:USERPROFILE)
Write-Output ("TEMP: {0}" -f $env:TEMP)
Write-Output ("TMP: {0}" -f $env:TMP)
Write-Output ("Computer: {0} | User: {1}" -f $env:COMPUTERNAME, $env:USERNAME)
Write-Output ("Windows directory: {0} | SystemRoot: {1}" -f $env:windir, $env:SystemRoot)
Write-Output 'PATH entries:'
$entries = @($env:PATH -split ';' | Where-Object { $_.Trim() })
if ($entries.Count -eq 0) { Write-Output '  (PATH is empty)' } else {
  foreach ($e in $entries) { Write-Output ("  {0}" -f $e) }
}
`;

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------
const noArgsSchema = { type: 'object', properties: {} };

const READ_TOOL_DEFS = [
  {
    name: 'get_system_info',
    description: 'OS/build, architecture, hostname, user, uptime, CPU, RAM, drives, GPU.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_SYSTEM_INFO })
  },
  {
    name: 'get_disk_health',
    description: 'Physical disks and volumes with health, status, size, free space.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_DISK_HEALTH })
  },
  {
    name: 'list_processes',
    description: 'Top processes by memory (PID, MB, name).',
    inputSchema: {
      type: 'object',
      properties: { count: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'How many processes (1-50, default 10).' } }
    },
    prepare: (args) => ({ env: { WA_COUNT: String(intArg(args.count, 10, 1, 50)) }, script: SCRIPT_LIST_PROCESSES })
  },
  {
    name: 'list_services',
    description: 'List Windows services with status and start type.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: { type: 'string', description: 'Optional name/display-name substring filter.' },
        status: { type: 'string', enum: ['running', 'stopped', 'all'], default: 'running', description: 'Service status filter (default running).' },
        max: { type: 'integer', minimum: 1, maximum: 100, default: 30, description: 'Max rows (1-100, default 30).' }
      }
    },
    prepare: (args) => ({
      env: {
        WA_FILTER: strArg(args.filter, 'filter', { max: 120 }),
        WA_STATUS: statusArg(args.status),
        WA_MAX: String(intArg(args.max, 30, 1, 100))
      },
      script: SCRIPT_LIST_SERVICES
    })
  },
  {
    name: 'get_event_logs',
    description: 'Recent Error/Critical events from System and Application logs.',
    inputSchema: {
      type: 'object',
      properties: { count: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'How many events (1-50, default 10).' } }
    },
    prepare: (args) => ({ env: { WA_COUNT: String(intArg(args.count, 10, 1, 50)) }, script: SCRIPT_EVENT_LOGS })
  },
  {
    name: 'get_network_info',
    description: 'Active adapters, IP, gateway, DNS, DHCP, and listening TCP ports with PID/process.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_NETWORK_INFO })
  },
  {
    name: 'get_firewall_rules',
    description: 'Firewall rules summary (name, direction, action, enabled, port), max 50.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'Optional display-name substring filter.' } }
    },
    prepare: (args) => ({
      env: { WA_FILTER: strArg(args.name, 'name', { max: 120 }) },
      script: SCRIPT_FIREWALL_RULES
    })
  },
  {
    name: 'list_installed_apps',
    description: 'Installed programs from registry uninstall keys (name + version, max 80).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_INSTALLED_APPS })
  },
  {
    name: 'list_hotfixes',
    description: 'Installed Windows updates/hotfixes, newest first (max 30).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_HOTFIXES })
  },
  {
    name: 'get_startup_items',
    description: 'Auto-start programs from Run/RunOnce registry keys and startup folders.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_STARTUP_ITEMS })
  },
  {
    name: 'get_scheduled_tasks',
    description: 'Scheduled tasks with state, last run time, and last result (max 40).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_SCHEDULED_TASKS })
  },
  {
    name: 'search_files',
    description: 'Search files by name pattern under a folder (max depth 2, max 30 results, read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Folder to search, e.g. C:\\Users\\me\\Downloads.' },
        pattern: { type: 'string', description: 'File-name wildcard pattern, e.g. *.log or report*.docx.' }
      },
      required: ['path', 'pattern']
    },
    prepare: (args) => {
      const root = strArg(args.path, 'path', { required: true, max: 500 });
      const pattern = strArg(args.pattern, 'pattern', { required: true, max: 128 });
      if (/[\\/]/.test(pattern)) throw new Error('pattern must be a file-name pattern without slashes, e.g. *.log.');
      return { env: { WA_PATH: root, WA_PATTERN: pattern }, script: SCRIPT_SEARCH_FILES };
    }
  },
  {
    name: 'read_file_text',
    description: 'Read a text file, up to the first 200 lines.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Full path of the text file to read.' } },
      required: ['path']
    },
    prepare: (args) => ({
      env: { WA_PATH: strArg(args.path, 'path', { required: true, max: 1000 }) },
      script: SCRIPT_READ_FILE
    })
  },
  {
    name: 'get_restore_points',
    description: 'List System Restore points.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_RESTORE_POINTS })
  },
  {
    name: 'get_recent_changes',
    description: 'Apps installed/modified in the last 14 days plus recent updates.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_RECENT_CHANGES })
  },
  {
    name: 'get_problem_devices',
    description: 'PnP devices with Status Error or Unknown (class, name, status, instance ID).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_PROBLEM_DEVICES })
  },
  {
    name: 'get_defender_status',
    description: 'Microsoft Defender AV status, signature age, real-time protection, last scans.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_DEFENDER_STATUS })
  },
  {
    name: 'get_bitlocker_status',
    description: 'BitLocker volume protection, status, and encryption percent.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_BITLOCKER_STATUS })
  },
  {
    name: 'get_printers',
    description: 'Printers (status, port, shared) and their print jobs.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_PRINTERS })
  },
  {
    name: 'get_audio_devices',
    description: 'Sound devices and PnP audio devices with status.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_AUDIO_DEVICES })
  },
  {
    name: 'get_wifi_profiles',
    description: 'Saved Wi-Fi profiles (including saved passwords when elevated) and current Wi-Fi connection details.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_WIFI_PROFILES })
  },
  {
    name: 'get_proxy_settings',
    description: 'WinINET proxy registry values, WinHTTP proxy, and proxy env vars.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_PROXY_SETTINGS })
  },
  {
    name: 'get_hosts_file',
    description: 'Show the hosts file (first 80 lines) and active entry count.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_HOSTS_FILE })
  },
  {
    name: 'get_minidumps',
    description: 'List crash dumps (Minidump folder and MEMORY.DMP).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_MINIDUMPS })
  },
  {
    name: 'get_smart_status',
    description: 'SMART/storage reliability counters and health for physical disks (best effort).',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_SMART_STATUS })
  },
  {
    name: 'get_battery_health',
    description: 'Battery health summary via powercfg battery report if a battery is present.',
    inputSchema: noArgsSchema,
    prepare: () => {
      ensureTmpDir();
      const out = path.join(TMP_DIR, 'battery-' + crypto.randomBytes(6).toString('hex') + '.xml');
      return { env: { WA_BATTERY_XML: out }, script: SCRIPT_BATTERY_HEALTH, cleanupFiles: [out] };
    }
  },
  {
    name: 'get_env_summary',
    description: 'PATH, TEMP, user profile, PowerShell version, execution policy.',
    inputSchema: noArgsSchema,
    prepare: () => ({ env: {}, script: SCRIPT_ENV_SUMMARY })
  }
];

const TOOL_DEFINITIONS = [
  ...READ_TOOL_DEFS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
  {
    name: 'run_command',
    description: 'Run ANY PowerShell or cmd command. Leave elevated false for normal commands; use elevated true only if a command truly needs Administrator. Critical commands show a Yes/No popup. Ask the user in chat before any critical or irreversible action if you are unsure.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Exact command text to run.' },
        shell: { type: 'string', enum: ['powershell', 'cmd'], default: 'powershell', description: 'powershell (default) or cmd.' },
        timeout_seconds: { type: 'integer', minimum: 1, maximum: 900, default: 120, description: 'Timeout in seconds (1-900, default 120).' },
        elevated: { type: 'boolean', default: false, description: 'Run as administrator via UAC. Leave false for normal commands; ignored when LM Studio is already running as Administrator.' }
      },
      required: ['command']
    }
  },
  {
    name: 'create_restore_point',
    description: 'Create a System Restore point (Checkpoint-Computer). Asks via Yes/No popup, then UAC. Ask the user in chat before any critical or irreversible action if you are unsure.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string', default: 'Before LM Studio fix', description: 'Restore point description.' }
      }
    }
  }
];

const READ_TOOLS = new Map(READ_TOOL_DEFS.map((t) => [t.name, t]));

// ---------------------------------------------------------------------------
// Tool handlers
// ---------------------------------------------------------------------------
async function handleReadTool(tool, args) {
  const prepared = tool.prepare(args || {});
  const env = { ...process.env, ...(prepared.env || {}) };
  try {
    const res = await runPsEncoded(prepared.script, { timeoutMs: READ_TIMEOUT_MS, env });
    let text = normalizeNewlines(res.stdout).trim();
    const err = normalizeNewlines(cleanStderr(res.stderr)).trim();
    if (res.timedOut) {
      text = `Tool timed out after ${READ_TIMEOUT_MS / 1000} seconds.` + (text ? `\nPartial output:\n${text}` : '');
    } else if (!text) {
      if (res.spawnError) text = `Tool failed to start: ${err || 'PowerShell could not be started.'}`;
      else if (err) text = `Tool failed (exit code ${res.exitCode}): ${err}`;
      else text = `No results returned (exit code ${res.exitCode}).`;
    }
    return {
      text: truncateText(text, MAX_READ_OUTPUT),
      isError: false,
      exitCode: res.timedOut ? 124 : res.exitCode,
      critical: false,
      confirmed: null
    };
  } finally {
    for (const f of (prepared.cleanupFiles || [])) {
      try { fs.rmSync(f, { force: true }); } catch { /* ignore */ }
    }
  }
}

async function handleRunCommand(args) {
  if (typeof args.command !== 'string' || !args.command.trim()) {
    throw new Error('command is required and must be a non-empty string.');
  }
  if (args.command.length > 100000) throw new Error('command is too long (max 100000 characters).');
  if (args.command.includes('\0')) throw new Error('command must not contain null characters.');
  const commandText = args.command;

  let shell = 'powershell';
  if (args.shell !== undefined && args.shell !== null && String(args.shell).trim() !== '') {
    shell = String(args.shell).trim().toLowerCase();
  }
  if (shell !== 'powershell' && shell !== 'cmd') {
    throw new Error("shell must be 'powershell' or 'cmd'.");
  }

  const timeoutSeconds = intArg(args.timeout_seconds, 120, 1, 900);
  const requestedElevated = boolArg(args.elevated, 'elevated', false);
  // When LM Studio is already running as Administrator, do not spawn another
  // RunAs process (which causes a UAC prompt on every elevated request).
  const elevated = requestedElevated && !CURRENTLY_ELEVATED;
  const critical = needsConfirmation(commandText);

  if (critical) {
    const approved = await askConfirmation(commandText, shell, elevated);
    if (!approved) {
      return {
        text: 'Cancelled by user. Command was not run.',
        isError: false,
        exitCode: null,
        critical: true,
        confirmed: false,
        note: 'confirmation-declined'
      };
    }
  }

  let res;
  if (elevated) {
    res = await runElevatedRaw({ shell, commandText, timeoutMs: timeoutSeconds * 1000 });
  } else {
    res = await runCommandDirect(commandText, shell, timeoutSeconds);
  }

  if (res.timedOut) {
    const partial = combineOutput(res.stdout, res.stderr);
    const body = (partial ? partial + '\n' : '') + `Command timed out after ${timeoutSeconds} seconds.`;
    return {
      text: `Exit code: 124\nOutput:\n${truncateText(body, MAX_CMD_OUTPUT)}`,
      isError: false,
      exitCode: 124,
      critical,
      confirmed: critical ? true : null,
      note: 'timeout'
    };
  }

  if (res.elevationFailed) {
    return {
      text: 'Elevation cancelled or failed.',
      isError: false,
      exitCode: null,
      critical,
      confirmed: critical ? true : null,
      note: 'elevation-cancelled'
    };
  }

  let exitCode = res.exitCode;
  if (exitCode === null || exitCode === undefined) exitCode = -1;
  let combined = combineOutput(res.stdout, res.stderr);
  if (!combined.trim()) combined = '(no output)';
  const text = `Exit code: ${exitCode}\nOutput:\n${truncateText(combined, MAX_CMD_OUTPUT)}`;
  return {
    text,
    isError: false,
    exitCode,
    critical,
    confirmed: critical ? true : null
  };
}

const SCRIPT_RESTORE_POINT = String.raw`$descPath = Join-Path $PSScriptRoot 'desc.txt'
$desc = [System.IO.File]::ReadAllText($descPath, [System.Text.Encoding]::UTF8)
$ErrorActionPreference = 'Stop'
try {
    Checkpoint-Computer -Description $desc -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop
    Write-Output ("Restore point created successfully: {0}" -f $desc)
    exit 0
} catch {
    Write-Output ("Could not create restore point: {0}" -f $_.Exception.Message)
    Write-Output ''
    Write-Output 'System Protection may be disabled, the once-per-24-hours limit may have been reached, or required services are unavailable.'
    Write-Output ''
    Write-Output 'Manual steps to enable System Protection:'
    Write-Output '1. Press Win+R and run: SystemPropertiesProtection.exe'
    Write-Output '2. Select the system drive (usually C:) and click Configure.'
    Write-Output "3. Choose 'Turn on system protection', set disk space, then click Apply and OK."
    Write-Output "   Or in an elevated PowerShell: Enable-ComputerRestore -Drive 'C:\'"
    Write-Output '4. Retry in an elevated PowerShell: Checkpoint-Computer -Description "<text>" -RestorePointType MODIFY_SETTINGS'
    Write-Output '   If blocked by the once-per-24-hours limit, wait 24 hours or set SystemRestorePointCreationFrequency=0 (DWORD) under HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore.'
    exit 1
}
`;

async function handleRestorePoint(args) {
  let desc = 'Before LM Studio fix';
  if (args.description !== undefined && args.description !== null) {
    if (typeof args.description !== 'string') throw new Error('description must be a string.');
    const s = args.description.trim();
    if (s.length > 200) throw new Error('description is too long (max 200 characters).');
    if (/[\x00-\x1f\x7f]/.test(s)) throw new Error('description must not contain control characters or newlines.');
    if (s) desc = s;
  }

  const display = `Checkpoint-Computer -Description "${desc}" -RestorePointType MODIFY_SETTINGS`;
  const approved = await askConfirmation(display, 'powershell', true);
  if (!approved) {
    return {
      text: 'Cancelled by user. Command was not run.',
      isError: false,
      exitCode: null,
      critical: true,
      confirmed: false,
      note: 'confirmation-declined'
    };
  }

  const res = await runElevatedRaw({
    shell: 'powershell',
    commandText: SCRIPT_RESTORE_POINT,
    timeoutMs: 300000,
    extraFiles: { 'desc.txt': desc }
  });

  if (res.timedOut) {
    const partial = combineOutput(res.stdout, res.stderr);
    return {
      text: truncateText((partial ? partial + '\n' : '') + 'Restore point creation timed out or UAC was not answered in time.', MAX_CMD_OUTPUT),
      isError: false,
      exitCode: 124,
      critical: true,
      confirmed: true,
      note: 'timeout'
    };
  }
  if (res.elevationFailed) {
    return {
      text: 'Elevation cancelled or failed. Restore point was not created.',
      isError: false,
      exitCode: null,
      critical: true,
      confirmed: true,
      note: 'elevation-cancelled'
    };
  }
  const exitCode = res.exitCode === null || res.exitCode === undefined ? 1 : res.exitCode;
  let combined = combineOutput(res.stdout, res.stderr);
  if (!combined.trim()) {
    combined = exitCode === 0 ? 'Restore point request completed.' : 'Restore point creation failed with no output.';
  }
  return {
    text: truncateText(combined, MAX_CMD_OUTPUT),
    isError: false,
    exitCode,
    critical: true,
    confirmed: true
  };
}

// ---------------------------------------------------------------------------
// MCP / JSON-RPC plumbing
// ---------------------------------------------------------------------------
function send(message) {
  try { process.stdout.write(JSON.stringify(message) + '\n'); } catch { /* ignore */ }
}

async function handleToolsCall(id, params) {
  const name = params && typeof params.name === 'string' ? params.name : '';
  const args = params && params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
    ? params.arguments
    : {};

  let outcome;
  try {
    if (name === 'run_command') {
      outcome = await handleRunCommand(args);
    } else if (name === 'create_restore_point') {
      outcome = await handleRestorePoint(args);
    } else if (READ_TOOLS.has(name)) {
      outcome = await handleReadTool(READ_TOOLS.get(name), args);
    } else {
      appendLog({ tool: name || '(missing)', args, exitCode: null, outputLength: 0, critical: null, confirmed: null, note: 'unknown-tool' });
      return { error: { code: -32602, message: `Unknown tool: ${name || '(missing)'}` } };
    }
  } catch (err) {
    const msg = `Error: ${err && err.message ? err.message : String(err)}`;
    outcome = { text: msg, isError: true, exitCode: null, critical: null, confirmed: null, note: 'validation-or-runtime-error' };
  }

  appendLog({
    tool: name,
    args,
    exitCode: outcome.exitCode ?? null,
    outputLength: outcome.text.length,
    critical: outcome.critical ?? false,
    confirmed: outcome.confirmed ?? null,
    ...(outcome.note ? { note: outcome.note } : {})
  });

  const result = { content: [{ type: 'text', text: outcome.text }] };
  if (outcome.isError) result.isError = true;
  return { result };
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } });
    return;
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  const id = hasId ? msg.id : null;

  if (typeof msg.method !== 'string') {
    if (hasId) send({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } });
    return;
  }

  // Notifications (no id) never receive a response.
  if (!hasId) return;

  try {
    switch (msg.method) {
      case 'initialize':
        send({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'system-cmd', version: '1.0.0' }
          }
        });
        break;
      case 'ping':
        send({ jsonrpc: '2.0', id, result: {} });
        break;
      case 'tools/list':
        send({ jsonrpc: '2.0', id, result: { tools: TOOL_DEFINITIONS } });
        break;
      case 'tools/call': {
        const out = await handleToolsCall(id, msg.params || {});
        if (out.error) send({ jsonrpc: '2.0', id, error: out.error });
        else send({ jsonrpc: '2.0', id, result: out.result });
        break;
      }
      default:
        send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${msg.method}` } });
    }
  } catch (err) {
    send({ jsonrpc: '2.0', id, error: { code: -32603, message: `Internal error: ${err && err.message ? err.message : String(err)}` } });
  }
}

let queue = Promise.resolve();

function processLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  if (Array.isArray(msg)) {
    // Batches are not required by MCP 2024-11-05; handle sequentially if sent.
    queue = queue.then(async () => {
      for (const item of msg) await handleMessage(item);
    }).catch(() => {});
    return;
  }
  queue = queue.then(() => handleMessage(msg)).catch((err) => {
    try {
      ensureLogDir();
      fs.appendFileSync(LOG_FILE, JSON.stringify({ timestamp: new Date().toISOString(), tool: '(internal)', error: String(err && err.message ? err.message : err) }) + '\n', 'utf8');
    } catch { /* ignore */ }
  });
}

ensureLogDir();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (trimmed === '--check-critical' || trimmed.startsWith('--check-critical ')) return;
  processLine(line);
});
rl.on('close', () => {
  queue.finally(() => process.exit(0));
});
process.on('uncaughtException', (err) => {
  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, JSON.stringify({ timestamp: new Date().toISOString(), tool: '(uncaught)', error: String(err && err.stack ? err.stack : err) }) + '\n', 'utf8');
  } catch { /* ignore */ }
});
process.on('unhandledRejection', () => { /* keep serving */ });

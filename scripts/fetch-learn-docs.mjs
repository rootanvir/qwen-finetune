#!/usr/bin/env node
// Download key official Microsoft Learn pages and convert them to markdown.
// Rules: GET requests only, learn.microsoft.com only (redirects off-host are rejected).
// Output: docs/sources/web/NN-<slug>.md (relative to the repository root).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = process.argv[2] ? path.resolve(process.argv[2]) : path.join(REPO_ROOT, 'docs', 'sources', 'web');
const ALLOWED_HOST = 'learn.microsoft.com';
const MAX_PAGES = 40;

const PS = 'https://learn.microsoft.com/en-us/powershell/module/';
const WSC = 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/';
const CANDIDATES = [
  ['get-process', PS + 'microsoft.powershell.management/get-process'],
  ['get-service', PS + 'microsoft.powershell.management/get-service'],
  ['get-winevent', PS + 'microsoft.powershell.diagnostics/get-winevent'],
  ['get-childitem', PS + 'microsoft.powershell.management/get-childitem'],
  ['get-netipconfiguration', PS + 'nettcpip/get-netipconfiguration'],
  ['get-nettcpconnection', PS + 'nettcpip/get-nettcpconnection'],
  ['test-netconnection', PS + 'nettcpip/test-netconnection'],
  ['get-netadapter', PS + 'netadapter/get-netadapter'],
  ['get-dnsclientserveraddress', PS + 'dnsclient/get-dnsclientserveraddress'],
  ['resolve-dnsname', PS + 'dnsclient/resolve-dnsname'],
  ['get-physicaldisk', PS + 'storage/get-physicaldisk'],
  ['get-disk', PS + 'storage/get-disk'],
  ['get-volume', PS + 'storage/get-volume'],
  ['get-storagereliabilitycounter', PS + 'storage/get-storagereliabilitycounter'],
  ['get-scheduledtask', PS + 'scheduledtasks/get-scheduledtask'],
  ['get-netfirewallrule', PS + 'netsecurity/get-netfirewallrule'],
  ['new-netfirewallrule', PS + 'netsecurity/new-netfirewallrule'],
  ['get-ciminstance', PS + 'cimcmdlets/get-ciminstance'],
  ['get-hotfix', PS + 'microsoft.powershell.management/get-hotfix'],
  ['checkpoint-computer', PS + 'microsoft.powershell.management/checkpoint-computer'],
  ['get-mpcomputerstatus', PS + 'defender/get-mpcomputerstatus'],
  ['get-bitlockervolume', PS + 'bitlocker/get-bitlockervolume'],
  ['get-printer', PS + 'printmanagement/get-printer'],
  ['get-pnpdevice', PS + 'pnpdevice/get-pnpdevice'],
  ['get-appxpackage', PS + 'appx/get-appxpackage'],
  ['get-localuser', PS + 'microsoft.powershell.localaccounts/get-localuser'],
  ['sfc', WSC + 'sfc'],
  ['dism', 'https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/dism-operating-system-package-servicing-command-line-options'],
  ['chkdsk', WSC + 'chkdsk'],
  ['netsh', WSC + 'netsh'],
  ['ipconfig', WSC + 'ipconfig'],
  ['bcdedit', WSC + 'bcdedit'],
  ['powercfg', 'https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/powercfg-command-line-options'],
  ['gpupdate', WSC + 'gpupdate'],
  ['gpresult', WSC + 'gpresult'],
  ['shutdown', WSC + 'shutdown'],
  ['winget', 'https://learn.microsoft.com/en-us/windows/package-manager/winget/'],
  ['windows-commands', WSC + 'windows-commands'],
  ['start-service', PS + 'microsoft.powershell.management/start-service'],
  ['stop-service', PS + 'microsoft.powershell.management/stop-service']
];

function decodeEntities(s) {
  const named = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '-', mdash: '-', lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"',
    hellip: '...', copy: '(c)', reg: '(R)', trade: '(TM)', middot: '-', bull: '*',
    rarr: '->', larr: '<-', uarr: '^', darr: 'v', times: 'x', divide: '/',
    le: '<=', ge: '>=', ne: '!=', deg: 'deg', plusmn: '+/-', euro: 'EUR', pound: 'GBP',
    yen: 'JPY', cent: 'c', sect: 'S', para: 'P', alpha: 'alpha', beta: 'beta', gamma: 'gamma',
    lambda: 'lambda', mu: 'mu', pi: 'pi', sigma: 'sigma', omega: 'omega'
  };
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (m, ent) => {
    if (ent[0] === '#') {
      const code = ent[1].toLowerCase() === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      try { return String.fromCodePoint(code); } catch { return ''; }
    }
    const k = ent.toLowerCase();
    return Object.prototype.hasOwnProperty.call(named, k) ? named[k] : m;
  });
}

function asciiClean(s) {
  return s
    .replace(/\u2014|\u2013/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x00-\x7F]/g, '');
}

function stripInlineTags(html) {
  const noTags = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:span|a|strong|b|em|i|code|kbd|sup|sub|u|mark|small|abbr|cite|q|s|del|ins|font|label|wbr)[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(noTags);
}

function htmlToText(fragment) {
  let s = fragment;
  s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  s = s.replace(/<nav[\s\S]*?<\/nav>/gi, ' ');
  s = s.replace(/<form[\s\S]*?<\/form>/gi, ' ');
  s = s.replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  s = s.replace(/<button[\s\S]*?<\/button>/gi, ' ');

  // Protect code blocks from later tag stripping (placeholders like <String[]> or <file>).
  const codeBlocks = [];
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (m, inner) => {
    let code = inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
    code = decodeEntities(code).replace(/\r\n/g, '\n').replace(/^\n+|\n+$/g, '');
    const token = '@@WINASSIST_CODE_' + codeBlocks.length + '@@';
    codeBlocks.push(code);
    return '\n\n' + token + '\n\n';
  });

  s = s.replace(/<\/(td|th)>/gi, ' | ');
  s = s.replace(/<\/(tr|table)>/gi, '\n');
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (m, lvl, inner) => {
    const t = stripInlineTags(inner).replace(/\s+/g, ' ').trim();
    return '\n\n' + '#'.repeat(Number(lvl)) + ' ' + t + '\n\n';
  });
  s = s.replace(/<li[^>]*>/gi, '\n- ');
  s = s.replace(/<\/(p|div|section|li|ul|ol|dl|dt|dd|blockquote|figure|figcaption|details|summary|table|thead|tbody|tfoot)>/gi, '\n');
  s = s.replace(/<(p|div|section|blockquote|figure|figcaption|details|summary|table)[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  s = s.replace(/[ \t]+\n/g, '\n');
  s = s.replace(/\n[ \t]+/g, '\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  s = s.replace(/[ \t]{2,}/g, ' ');

  const fb = s.lastIndexOf('\nFeedback\n');
  if (fb > s.length * 0.6) s = s.slice(0, fb);
  s = s.replace(/@@WINASSIST_CODE_(\d+)@@/g, (_m, n) => '```\n' + (codeBlocks[Number(n)] ?? '') + '\n```');
  return asciiClean(s).trim();
}

async function fetchPage(slug, url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== ALLOWED_HOST) {
    throw new Error('refusing non-official URL: ' + url);
  }
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) qwen-finetune-doc-fetch/1.0',
      'accept': 'text/html,application/xhtml+xml'
    },
    signal: AbortSignal.timeout(30000)
  });
  const finalUrl = new URL(res.url);
  if (finalUrl.hostname !== ALLOWED_HOST) throw new Error('redirected off learn.microsoft.com: ' + res.url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();

  let mainIdx = html.search(/<main\b[^>]*id="main"/i);
  if (mainIdx < 0) mainIdx = html.search(/<main\b/i);
  let fragment = html;
  if (mainIdx >= 0) {
    const endIdx = html.lastIndexOf('</main>');
    fragment = html.slice(mainIdx, endIdx > mainIdx ? endIdx : html.length);
    const h1Idx = fragment.search(/<h1\b/i);
    if (h1Idx > 0) fragment = fragment.slice(h1Idx);
  }
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : slug;
  title = title.replace(/\s*-\s*PowerShell\s*\|\s*Microsoft Learn\s*$/i, '').replace(/\s*\|\s*Microsoft Learn\s*$/i, '');
  let text = htmlToText(fragment);
  if (text.length < 700) throw new Error('content too short (' + text.length + ')');
  const header = `# ${title}\n\nSource: ${res.url}\nDownloaded: ${new Date().toISOString().slice(0, 10)} (official Microsoft Learn page; HTML converted to text)\n\n---\n\n`;
  return header + text.trim() + '\n';
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const results = [];
const failures = [];
console.log(`Output: ${OUT_DIR}`);
for (const [slug, url] of CANDIDATES) {
  if (results.length >= MAX_PAGES) break;
  try {
    const text = await fetchPage(slug, url);
    const idx = results.length + 1;
    const file = String(idx).padStart(2, '0') + '-' + slug + '.md';
    fs.writeFileSync(path.join(OUT_DIR, file), text, 'utf8');
    results.push({ file, source: url, chars: text.length });
    console.log(`OK   ${String(idx).padStart(2, '0')} ${slug} (${text.length} chars)`);
  } catch (e) {
    failures.push({ slug, url, error: String(e.message || e) });
    console.log(`FAIL ${slug}: ${e.message || e}`);
  }
}
console.log(`\nDownloaded ${results.length} pages, ${failures.length} failed.`);
if (results.length < 20) {
  console.error('Fewer than 20 official pages downloaded.');
  process.exitCode = 1;
}

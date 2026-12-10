// The pack's own check: `npm run check`. Node only, nothing to install.
//
// It checks the files of this repo: the file list, the demo data against docs/SHEET-CONTRACT.md, the demo workbook
// (its parts, its formulas against docs/ANALYSIS-TAB.md, character for character), the formulas' values computed by
// scripts/sheet-math.mjs against the sister engine's results saved in demo/expected-analysis.json and
// tests/vectors/, and the expected brief. It does NOT test Grok Bot or Google Sheets: Google computes the values the
// Bot reads, and the Bot writes the brief; neither runs here. docs/VALIDATION.md says what this proves and what the
// live test must still show.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as sm from './sheet-math.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- what the repo holds ----------

const FILES = [
  '.gitattributes', '.gitignore', '.github/workflows/ci.yml', 'LICENSE', 'README.md', 'SECURITY.md', 'package.json',
  'demo/EXPECTED-BRIEF.md', 'demo/crm.csv', 'demo/demo-profile.md', 'demo/demo-sheet.xlsx', 'demo/expected-analysis.json',
  'demo/meta.csv', 'demo/snapshot.csv',
  'docs/ANALYSIS-TAB.md', 'docs/METHOD-IN-GROK.md', 'docs/SHEET-CONTRACT.md', 'docs/VALIDATION.md',
  'public/brand/frontal-icon.svg', 'public/brand/frontal-logo-on-dark.svg', 'public/brand/frontal-logo-on-light.svg',
  'routines/WEEKDAY-BRIEF.md', 'scripts/check-pack.mjs', 'scripts/sheet-math.mjs',
  'setup/GROK-BOT-SETUP.md', 'setup/account-profile.template.md',
  'skills/META-ADS-BRIEF.md', 'skills/X-BUYER-LANGUAGE.md',
];
// Each vector folder holds vector.json, expected.json and the data files its vector.json names.
const VECTORS = [
  'account-mismatch', 'all-young', 'conflicting-rows', 'crm-header-only', 'currency-mismatch', 'empty-crm-window',
  'hostile', 'hostile-md', 'low-crm-to-meta-one', 'low-match-rate', 'no-crm', 'no-mapping', 'no-target',
  'lead-id-wildcard', 'qualified-after-as-of', 'snapshot-malformed', 'snapshot-missing', 'timezone-mismatch', 'zero-qualified-change',
  'zero-qualified-watch',
];
const DATA = ['meta.csv', 'crm.csv', 'snapshot.csv'];
// Files of the pack this repo started from, replaced by the files above; none may come back.
const REMOVED = [
  'IDEA.md', 'demo/README.md', 'demo/TRY-DEMO.md', 'demo/crm-leads.csv', 'demo/meta-ads.csv', 'docs/DATA-CONTRACT.md',
  'docs/META-CONNECTION.md', 'docs/X-RESEARCH.md', 'routines/DAILY.md', 'routines/WEEKLY.md',
  'skills/META-DAILY-REVIEW.md', 'skills/META-WEEKLY-REVIEW.md',
];
// The sister repo's files, which the docs name as the sister's; every other repo path a file names must exist here.
const SISTER_PATHS = new Set(['METHOD.md', 'docs/DATA.md', 'config.json', 'report.md', 'src/core.js', 'src/output.js', 'src/integrations.js', 'src/demo.js', 'bin/meta.js']);
// No Meta connector: the pack reads a Sheet only (the words are split so this file does not hold them).
const CONNECTOR = new RegExp(['M' + 'CP', 'graph\\.facebook', 'facebook\\.com/(ads|v[0-9])', '/ins' + 'ights', 'Ads Manager API', 'custom connector', 'Remote HTTPS', 'Marketing API', 'access[_ ]token'].join('|'), 'i');
const DASH = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);

const file = (p) => path.join(ROOT, p);
const read = (p) => fs.readFileSync(file(p), 'utf8');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sections = [];
function section(name, fn) {
  const fails = [];
  let detail = '';
  try {
    detail = fn((msg) => fails.push(msg)) || '';
  } catch (e) {
    fails.push(`stopped: ${e.message}`);
  }
  sections.push({ name, fails });
  if (fails.length) {
    console.log(`FAIL ${name}: ${fails.length} problem(s)`);
    for (const f of fails.slice(0, 12)) console.log(`     ${f}`);
    if (fails.length > 12) console.log(`     ... and ${fails.length - 12} more`);
  } else console.log(`ok   ${name}${detail ? `: ${detail}` : ''}`);
}

// ---------- shared readers ----------

const ADAPTATIONS = [
  ['Import a CRM export before any pipeline decision.', 'Fill the crm tab with a CRM export before any pipeline decision.'],
  ['Set rules.targetCostPerQualified (METHOD.md, section 2) to get a call.', 'Set rules.targetCostPerQualified in your profile and in this tab (METHOD.md, section 2) to get a call.'],
  ['Pass --to to include them.', 'Set analysisTo to include them.'],
  ['dates chosen with --from and --to', 'dates chosen with analysisFrom and analysisTo'],
];
/** The engine's words where it names its command line, in the pack's words (METHOD-IN-GROK.md lists them). */
const sheetWords = (s) => ADAPTATIONS.reduce((t, [a, b]) => t.split(a).join(b), s);

/** The demo profile, flat as a vector's settings are, from the oracle. */
function demoSettings(oracle) {
  const p = oracle.profile;
  return { accountId: p.accountId, currency: p.currency, timezone: p.timezone, ...p.rules, qualifiedStages: p.qualifiedStages, analysisFrom: p.analysisFrom, analysisTo: p.analysisTo };
}

/** The value a locator of expected.json points at, in an evaluated workbook. */
function locator(ev) {
  const an = sm.readAnalysis(ev);
  const rows = an.campaigns.filter((c) => c.row !== '');
  const findings = [];
  for (const [label, r] of an.labels) {
    if (/^(limit|insight|caveat):/.test(label)) {
      const v = ev.cell('analysis', r, 2);
      if (v !== '') findings.push(v);
    }
  }
  return (loc) => {
    let m;
    if (loc === 'first refusing check') {
      for (let r = 1; r <= ev.book.sheet('analysis').maxRow; r++) if (ev.cell('analysis', r, 3) === 'REFUSE') return ev.cell('analysis', r, 1);
      return '';
    }
    if (loc === 'campaign count') return rows.length;
    if (loc === 'findings count') return findings.length;
    if ((m = /^campaign (\d+): (.+)$/.exec(loc))) {
      const row = rows[Number(m[1]) - 1];
      if (!row) return '(no such campaign row)';
      if (!(m[2] in row)) throw new Error(`the campaign table has no column ${m[2]}`);
      return row[m[2]];
    }
    if ((m = /^finding (\d+)$/.exec(loc))) return findings[Number(m[1]) - 1] ?? '(no such finding)';
    return an.at(loc);
  };
}

const show = (v) => (v instanceof sm.SheetError ? `error ${v.code}` : JSON.stringify(v));
/** Compare evaluated cells with [locator, value, num|text] triples: numbers within a relative 1e-9, text exactly. */
function compareCells(ev, cells, fail, where) {
  const at = locator(ev);
  for (const [loc, want, kind] of cells) {
    let got;
    try {
      got = at(loc);
    } catch (e) {
      fail(`${where}: ${loc}: ${e.message}`);
      continue;
    }
    const ok = kind === 'num'
      ? typeof got === 'number' && Math.abs(got - want) <= 1e-9 * Math.max(1, Math.abs(want))
      : got === want;
    if (!ok) fail(`${where}: ${loc}: expected ${JSON.stringify(want)}, the formulas give ${show(got)}`);
  }
}

/** One shipped vector: the demo workbook with the vector's data and settings put in, its formulas computed and
 * compared with the engine's expected.json. Exported so the build's run tools can run it on other vector folders. */
export function checkVector(demoBytes, oracle, dir, demoDir = file('demo')) {
  const fails = [];
  const v = JSON.parse(fs.readFileSync(path.join(dir, 'vector.json'), 'utf8'));
  const expected = JSON.parse(fs.readFileSync(path.join(dir, 'expected.json'), 'utf8'));
  const data = {};
  for (const f of DATA) {
    const src = v.data.includes(f) ? path.join(dir, f) : path.join(demoDir, f);
    data[f.replace('.csv', '')] = sm.parseCsv(fs.readFileSync(src, 'utf8'));
  }
  const settings = { ...demoSettings(oracle), ...v.settings };
  const book = sm.withData(sm.readWorkbook(demoBytes), data, settings, { typed: !!v.build?.typed, typedIds: !!v.build?.typedIds });
  const ev = new sm.Evaluator(book);
  if (!expected.cells.some(([loc]) => loc === 'SHEET STATUS')) fails.push(`${v.name}: expected.json gives no SHEET STATUS`);
  compareCells(ev, expected.cells, (m) => fails.push(m), v.name);
  return { name: v.name, status: locator(ev)('SHEET STATUS'), cells: expected.cells.length, fails };
}

// ---------- the checks ----------

function main() {
  console.log('Checking the pack. This check does not test Grok Bot or Google Sheets (docs/VALIDATION.md).');
  const oracle = JSON.parse(read('demo/expected-analysis.json'));
  const demoBytes = fs.readFileSync(file('demo/demo-sheet.xlsx'));
  const book = sm.readWorkbook(demoBytes);
  let textFiles = [];

  section('files: exactly the allowlist, no link, special file or stray dotfile', (fail) => {
    const allowed = new Set(FILES);
    for (const name of VECTORS) {
      const dir = `tests/vectors/${name}`;
      allowed.add(`${dir}/vector.json`);
      allowed.add(`${dir}/expected.json`);
      if (fs.existsSync(file(`${dir}/vector.json`))) {
        const v = JSON.parse(read(`${dir}/vector.json`));
        if (v.name !== name) fail(`${dir}/vector.json names ${v.name}`);
        for (const f of v.data) {
          if (!DATA.includes(f)) fail(`${dir}/vector.json names a data file ${f}`);
          allowed.add(`${dir}/${f}`);
        }
      }
    }
    const found = [];
    const walk = (rel) => {
      for (const ent of fs.readdirSync(file(rel || '.'), { withFileTypes: true })) {
        const p = rel ? `${rel}/${ent.name}` : ent.name;
        if (!rel && ent.name === '.git') continue;
        const st = fs.lstatSync(file(p));
        if (st.isSymbolicLink()) fail(`${p} is a symbolic link`);
        else if (st.isDirectory()) walk(p);
        else if (!st.isFile()) fail(`${p} is not a regular file`);
        else found.push(p);
      }
    };
    walk('');
    for (const p of found) if (!allowed.has(p)) fail(`${p} is not on the allowlist`);
    for (const p of allowed) if (!found.includes(p)) fail(`${p} is missing`);
    for (const p of REMOVED) if (fs.existsSync(file(p))) fail(`${p} was removed and is back`);
    textFiles = found.filter((p) => !p.endsWith('.xlsx'));
    return `${found.length} files`;
  });

  section('text: no em or en dash, no Meta connector, every repo path named exists', (fail) => {
    let named = 0;
    for (const p of textFiles) {
      const buf = fs.readFileSync(file(p));
      const t = buf.toString('utf8');
      if (!Buffer.from(t, 'utf8').equals(buf)) fail(`${p} is not UTF-8`);
      t.split('\n').forEach((line, i) => {
        if (DASH.test(line)) fail(`${p}:${i + 1} holds an em or en dash`);
        if (p !== 'scripts/check-pack.mjs' && CONNECTOR.test(line)) fail(`${p}:${i + 1} names a Meta connector or API: ${line.match(CONNECTOR)[0]}`);
      });
      if (!p.endsWith('.md')) continue;
      const refs = [];
      for (const m of t.matchAll(/`([A-Za-z0-9_./-]+)`/g)) {
        if (/^(\.github|demo|docs|public|routines|scripts|setup|skills|tests)\/[A-Za-z0-9_./-]*[A-Za-z0-9]$/.test(m[1]) || /^(README\.md|SECURITY\.md|LICENSE|package\.json)$/.test(m[1])) refs.push(m[1]);
      }
      for (const m of t.matchAll(/\]\(([^)\s#]+)(#[^)]*)?\)/g)) {
        if (/^[a-z]+:/i.test(m[1])) continue;
        refs.push(path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1])));
      }
      for (const r of refs) {
        if (SISTER_PATHS.has(r)) continue;
        named++;
        if (!fs.existsSync(file(r))) fail(`${p} names ${r}, which is not in the repo`);
      }
    }
    return `${textFiles.length} text files, ${named} path mentions`;
  });

  section('package.json: no dependencies, the check script', (fail) => {
    const pkg = JSON.parse(read('package.json'));
    if (pkg.name !== 'grok-bot-meta-ads-brief') fail('name is not grok-bot-meta-ads-brief');
    if (pkg.license !== 'MIT') fail('license is not MIT');
    for (const k of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) if (pkg[k]) fail(`package.json has ${k}`);
    if (pkg.scripts?.check !== 'node scripts/check-pack.mjs') fail('the check script is not node scripts/check-pack.mjs');
  });

  section('demo data: the contract\'s columns, formats and dates', (fail) => {
    const csv = (n) => sm.parseCsv(read(`demo/${n}.csv`));
    const meta = csv('meta');
    const crm = csv('crm');
    const snap = csv('snapshot');
    const want = {
      meta: 'account_id,campaign_id,campaign_name,date,currency,timezone,spend,leads,impressions,clicks',
      crm: 'lead_id,campaign_id,stage,created_date,qualified_date',
      snapshot: 'meta_exported_at,crm_as_of,timezone,window_start,window_end',
    };
    for (const [n, rows] of [['meta', meta], ['crm', crm], ['snapshot', snap]]) {
      if (rows[0]?.join(',') !== want[n]) fail(`demo/${n}.csv: the header row is not ${want[n]}`);
      rows.slice(1).forEach((r, i) => {
        if (r.length !== rows[0].length) fail(`demo/${n}.csv row ${i + 2}: ${r.length} fields`);
      });
    }
    const day = (s) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (!m) return false;
      const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
    };
    const plain = (s) => /^\d+(\.\d+)?$/.test(s) && s.replace(/^0+(?=\d)|\./g, '').replace(/^0+/, '').length <= 15;
    const whole = (s) => /^\d+$/.test(s) && s.length <= 15;
    if (snap.length !== 2) fail('demo/snapshot.csv: not exactly one value row');
    const [exportedAt, asOf, tz, winStart, winEnd] = snap[1] || [];
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(exportedAt || '') || !day(exportedAt.slice(0, 10))) fail('meta_exported_at is not YYYY-MM-DDTHH:MM:SS local time');
    const exportDay = (exportedAt || '').slice(0, 10);
    if (!day(asOf || '')) fail('crm_as_of is not a YYYY-MM-DD day');
    if (!day(winStart || '') || !day(winEnd || '')) fail('the snapshot window is not two YYYY-MM-DD days');
    if (!(winStart <= winEnd)) fail('window_start is after window_end');
    if (!(winEnd <= exportDay && winEnd <= asOf)) fail('window_end is after an export date');
    const prof = oracle.profile;
    if (tz !== prof.timezone) fail('the snapshot time zone is not the profile\'s');
    const accKey = (s) => s.trim().replace(/^act_/i, '');
    const seen = new Set();
    const ids = new Map();
    meta.slice(1).forEach((r, i) => {
      const at = `demo/meta.csv row ${i + 2}`;
      const [acc, cid, name, date, cur, mtz, spend, leads, imp, clicks] = r;
      if (accKey(acc) !== accKey(prof.accountId) || cur !== prof.currency || mtz !== prof.timezone) fail(`${at}: another account, currency or time zone than the profile`);
      if (!cid || /[*?~]/.test(cid)) fail(`${at}: campaign_id empty or with * ? ~`);
      if (/[\t\r\n]/.test(name)) fail(`${at}: a tab or line break in campaign_name`);
      if (!day(date)) fail(`${at}: date is not a YYYY-MM-DD day`);
      else if (date < winStart || date > winEnd || date > exportDay) fail(`${at}: date outside the snapshot window or after the export`);
      if (!/^[A-Z]{3}$/.test(cur)) fail(`${at}: currency is not three capital letters`);
      if (!plain(spend)) fail(`${at}: spend is not a plain decimal`);
      for (const n of [leads, imp, clicks]) if (!whole(n)) fail(`${at}: a count is not a whole number`);
      const key = `${cid}|${date}`;
      if (seen.has(key)) fail(`${at}: a second row for the same campaign and day`);
      seen.add(key);
      const low = cid.toLowerCase();
      if (ids.has(low) && ids.get(low) !== cid) fail(`${at}: campaign IDs ${cid} and ${ids.get(low)} differ only by case`);
      ids.set(low, cid);
    });
    const leadIds = new Set();
    crm.slice(1).forEach((r, i) => {
      const at = `demo/crm.csv row ${i + 2}`;
      const [lead, , stage, created, qualified] = r;
      if (!lead || !stage) fail(`${at}: no lead ID or no stage`);
      if (/[*?~]/.test(lead) || /[*?~]/.test(r[1])) fail(`${at}: * ? ~ in lead_id or campaign_id`);
      if (/\||  |[\t\r\n\u00a0]/.test(stage)) fail(`${at}: the stage holds | or odd spaces`);
      if (leadIds.has(lead.toLowerCase())) fail(`${at}: a second row for the same lead`);
      leadIds.add(lead.toLowerCase());
      if (!day(created)) fail(`${at}: created_date is not a YYYY-MM-DD day`);
      if (qualified !== '' && !day(qualified)) fail(`${at}: qualified_date is not a YYYY-MM-DD day`);
      if (created > asOf || (qualified && qualified > asOf)) fail(`${at}: a date after crm_as_of`);
      if (qualified && qualified < created) fail(`${at}: qualified_date before created_date`);
    });
    // The workbook's data tabs hold these files, cell for cell, as text.
    for (const [n, rows] of [['meta', meta], ['crm', crm], ['snapshot', snap]]) {
      const sheet = book.sheet(n);
      const wantCells = new Map();
      rows.forEach((r, i) => r.forEach((v, j) => wantCells.set(`${i + 1},${j + 1}`, v)));
      let bad = 0;
      for (const cell of sheet.cells.values()) {
        const w = wantCells.get(`${cell.r},${cell.c}`);
        if (w === undefined || !(cell.type === 's' || cell.type === 'inlineStr') || cell.formula !== undefined || cell.value !== w) bad++;
      }
      if (bad || sheet.cells.size !== wantCells.size) fail(`demo-sheet.xlsx ${n} tab differs from demo/${n}.csv (${bad} cells)`);
    }
    // The demo profile file, the oracle and the workbook's settings hold the same values.
    const md = read('demo/demo-profile.md');
    const field = (k) => (md.match(new RegExp(`^- ${k.replace('.', '\\.')}: ?(.*)$`, 'm')) || [])[1]?.trim();
    const an = sm.readAnalysis(new sm.Evaluator(book));
    const asText = (v) => (v === null || v === undefined ? '' : Array.isArray(v) ? v.join(', ') : String(v));
    const stagesRow = an.labels.get('qualifiedStages (B to I, one per cell)');
    const sheetStages = [2, 3, 4, 5, 6, 7, 8, 9].map((c) => book.sheet('analysis').cell(`${sm.colName(c)}${stagesRow}`)?.value).filter((v) => v !== undefined && v !== null);
    const pairs = [['company', prof.company, null], ['accountId', prof.accountId], ['currency', prof.currency], ['timezone', prof.timezone],
      ...['targetCostPerQualified', 'confidence', 'conversionLagDays', 'minCrmMatchRate', 'minCrmToMetaRate'].map((k) => [`rules.${k}`, prof.rules[k]]),
      ['qualifiedStages', prof.qualifiedStages, sheetStages], ['analysisFrom', prof.analysisFrom], ['analysisTo', prof.analysisTo]];
    for (const [k, o, s] of pairs) {
      if (field(k) !== asText(o)) fail(`demo/demo-profile.md ${k} is not the oracle's ${asText(o)}`);
      if (s === null) continue;
      const cellValue = s !== undefined ? s : book.sheet('analysis').cell(`B${an.labels.get(k)}`)?.value;
      if (asText(cellValue) !== asText(o)) fail(`the workbook's setting ${k} is not the oracle's ${asText(o)}`);
    }
    return `${meta.length - 1} meta rows, ${crm.length - 1} crm rows, window ${winStart} to ${winEnd}`;
  });

  section('workbook: parts, sheets, properties, no dash in a cell', (fail) => {
    const PARTS = ['[Content_Types].xml', '_rels/.rels', 'docProps/app.xml', 'docProps/core.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/theme/theme1.xml', 'xl/workbook.xml',
      'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/sheet3.xml', 'xl/worksheets/sheet4.xml', 'xl/worksheets/sheet5.xml'];
    const parts = [...book.zip.keys()];
    for (const p of parts) if (!PARTS.includes(p) && p !== 'xl/sharedStrings.xml') fail(`an unexpected part ${p} (a macro, external link or other content)`);
    for (const p of PARTS) if (!book.zip.has(p)) fail(`the part ${p} is missing`);
    const text = (p) => book.zip.get(p)?.data.toString('utf8') || '';
    if (/macroEnabled|vbaProject|externalLink|oleObject|activeX/i.test(text('[Content_Types].xml') + text('xl/_rels/workbook.xml.rels'))) fail('a macro or external link is declared');
    const names = book.sheets.map((s) => s.name).join(',');
    if (names !== 'analysis,meta,crm,snapshot,calc') fail(`the sheets are ${names}, not analysis,meta,crm,snapshot,calc`);
    for (const s of book.sheets) if (s.state !== 'visible') fail(`the sheet ${s.name} is ${s.state}`);
    if (/<definedName\b/.test(text('xl/workbook.xml'))) fail('the workbook defines names');
    if (/<dc:creator>[^<]|<cp:lastModifiedBy>[^<]/.test(text('docProps/core.xml'))) fail('an author property is set');
    if (/<(Company|Manager)>[^<]/.test(text('docProps/app.xml'))) fail('a company or manager property is set');
    let strings = 0;
    for (const s of book.sheets) {
      if (DASH.test(s.name)) fail(`the sheet name ${s.name} holds a dash`);
      for (const c of s.cells.values()) {
        for (const t of [c.formula, typeof c.value === 'string' ? c.value : undefined]) {
          if (t === undefined) continue;
          strings++;
          if (DASH.test(t)) fail(`${s.name}!${c.addr} holds an em or en dash`);
        }
      }
    }
    return `${parts.length} parts, ${strings} strings and formulas`;
  });

  section('workbook formulas: exactly docs/ANALYSIS-TAB.md, nowhere else', (fail) => {
    const spec = read('docs/ANALYSIS-TAB.md').split('\n');
    const cap = /`meta` rows 2 to (\d+), `crm` rows 2 to (\d+), (\d+) campaign slots \(rows (\d+) to (\d+)\), and the settling-point search up to n = (\d+)/.exec(spec.join('\n'));
    if (!cap) throw new Error('docs/ANALYSIS-TAB.md does not state the capacity');
    const [mLast, cLast, , s, e, nMax] = cap.slice(1).map(Number);
    const want = new Map(); // "sheet!ADDR" -> { formula, array }
    const shift = (f, delta) => f.split(/("(?:[^"]|"")*")/).map((part, i) => (i % 2 ? part : part.replace(/(?<![A-Za-z0-9_.$])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![0-9A-Za-z_(.])/g, (m, a, col, b, row) => (b ? m : `${a}${col}${Number(row) + delta}`)))).join('');
    let tab = null;
    for (const line of spec) {
      if (line.startsWith('## ')) tab = /`(analysis|calc)`/.exec(line)?.[1] || null;
      const m = /^\| ([A-Z]+)(\d*) \| (.*?) \| `=(.*)` \|$/.exec(line);
      if (!tab || !m) continue;
      const [, col, row, holds, raw] = m;
      const formula = raw.replace(/\\\|/g, '|');
      const array = holds.includes('(array formula)');
      if (tab === 'analysis') {
        const r = Number(row);
        if (r === s && /repeat it with their own row number/.test(holds)) {
          for (let k = s; k <= e; k++) want.set(`analysis!${col}${k}`, { formula: shift(formula, k - s), array });
        } else want.set(`analysis!${col}${r}`, { formula, array });
      } else {
        const last = holds.startsWith('meta ') ? mLast : holds.startsWith('crm ') ? cLast : 0;
        if (!last) fail(`calc column ${col}: neither a meta nor a crm helper`);
        for (let k = 2; k <= last; k++) want.set(`calc!${col}${k}`, { formula: shift(formula, k - 2), array });
      }
    }
    let seen = 0;
    for (const sh of book.sheets) {
      for (const c of sh.cells.values()) {
        if (c.formula === undefined) continue;
        const key = `${sh.name}!${c.addr}`;
        const w = want.get(key);
        if (!w) fail(`${key} holds a formula the spec does not list`);
        else if (c.formula !== w.formula) fail(`${key}: the formula differs from the spec`);
        else if (!!c.array !== w.array) fail(`${key}: ${w.array ? 'not' : 'is'} an array formula`);
        else if (c.formulaAttrs?.t === 'shared') fail(`${key}: a shared formula`);
        seen++;
      }
    }
    for (const key of want.keys()) {
      const [sh, addr] = key.split('!');
      if (book.sheet(sh).cell(addr)?.formula === undefined) fail(`${key}: the spec's formula is missing`);
    }
    const calc = book.sheet('calc');
    const ncol = /Column ([A-Z]+) holds the numbers 1 to (\d+)\./.exec(spec.join('\n'));
    if (!ncol || Number(ncol[2]) !== nMax) fail('the spec does not name the settling-point column');
    else for (let n = 1; n <= nMax; n++) if (calc.cell(`${ncol[1]}${n + 1}`)?.value !== n) fail(`calc!${ncol[1]}${n + 1} is not ${n}`);
    return `${seen} formulas, each equal to the spec`;
  });

  section('the oracle: source hashes, and the demo\'s formulas equal the sister engine', (fail) => {
    for (const [p, h] of Object.entries(oracle.sources)) if (sha256(fs.readFileSync(file(p))) !== h) fail(`${p}: SHA-256 is not the oracle's`);
    const a = oracle.analysis;
    const cells = [['SHEET STATUS', 'OK', 'text']];
    const num = (loc, v) => cells.push(v === null || v === undefined ? [loc, '', 'text'] : [loc, v, 'num']);
    const text = (loc, v) => cells.push([loc, v ?? '', 'text']);
    const cv = a.coverage;
    const fr = a.freshness;
    num('Meta leads', cv.metaLeads);
    num('spend', a.totalSpend);
    num('CRM leads created in the window', cv.crmRows);
    num('matched (carry the ID of a campaign in the window)', cv.crmMatched);
    num('unmatched', cv.crmUnmatched);
    num('match rate', cv.matchRate);
    num('CRM-to-Meta rate', cv.crmToMetaRate);
    text('from', a.from);
    text('to', a.to);
    text('how the window ends', fr.windowEnd);
    num('window days', fr.windowDays);
    num('leads in the window younger than the lag', fr.youngLeads);
    text('matured through', fr.maturedThrough);
    text('latest meta date', fr.latestAdDate);
    text('latest CRM created date', fr.latestCrmDate);
    num('leads with a qualified_date', fr.observedLag ? fr.observedLag.leads : 0);
    num('campaign count', a.campaigns.length);
    a.campaigns.forEach((g, i) => {
      const w = `campaign ${i + 1}: `;
      text(`${w}campaign_id`, g.id);
      text(`${w}name`, g.name);
      num(`${w}spend`, g.spend);
      num(`${w}leads`, g.leads);
      num(`${w}cpl`, g.cpl);
      if (a.crmAvailable) {
        num(`${w}crm_leads`, g.crmLeads);
        num(`${w}qualified`, g.qualified);
        num(`${w}crm_to_meta`, g.crmToMetaRate);
      }
      num(`${w}cost_per_qualified`, g.costPerQualified);
      num(`${w}range_low`, g.costRange?.low);
      num(`${w}range_high`, g.costRange?.high);
      text(`${w}call`, g.call);
      text(`${w}next`, sheetWords(g.next));
    });
    num('findings count', a.findings.length);
    compareCells(new sm.Evaluator(book), cells, fail, 'demo');
    return `${cells.length} values within a relative 1e-9`;
  });

  section('the expected brief: demo/EXPECTED-BRIEF.md equals the brief rendered from the demo\'s cells', (fail) => {
    const ev = new sm.Evaluator(book);
    const an = sm.readAnalysis(ev);
    const method = read('docs/METHOD-IN-GROK.md').split('\n');
    const start = method.indexOf('## The brief');
    const open = method.indexOf('```', start);
    const close = method.indexOf('```', open + 1);
    if (start < 0 || open < 0 || close < 0) throw new Error('docs/METHOD-IN-GROK.md has no brief template');
    const md = read('demo/demo-profile.md');
    const field = (k) => (md.match(new RegExp(`^- ${k}: ?(.*)$`, 'm')) || [])[1]?.trim() ?? '';
    const value = (r) => {
      const v = ev.cell('analysis', r, 2);
      if (v instanceof sm.SheetError) {
        fail(`analysis!B${r} shows ${v.code}`);
        return '';
      }
      return v === null || v === undefined ? '' : String(v);
    };
    const out = [];
    for (const t of method.slice(open + 1, close)) {
      const range = /^\{n\}\. \{each non-empty cell from B(\d+) to B(\d+)/.exec(t);
      if (range) {
        const found = [];
        for (let r = Number(range[1]); r <= Number(range[2]); r++) if (value(r) !== '') found.push(value(r));
        if (found.length) found.forEach((f, k) => out.push(`${k + 1}. ${f}`));
        else out.push(`1. ${an.at('line: no finding')}`);
        continue;
      }
      if (t === '{column AG of each campaign row, in slot order}') {
        out.push(...an.campaigns.filter((c) => c.row !== '').map((c) => c.table_row));
        continue;
      }
      const only = /^\{B(\d+)\}$/.exec(t);
      if (only) {
        if (value(Number(only[1])) !== '') out.push(value(Number(only[1])));
        continue;
      }
      if (/\{B32\}/.test(t) && value(32) === '') fail('the demo has no CRM export: the freshness line would need its other form');
      out.push(t.replace(/\{B(\d+)\}/g, (_, r) => value(Number(r))).replace('{company}', field('company')).replace('{metaMaxAgeWeekdays}', field('metaMaxAgeWeekdays')).replace('{crmMaxAgeWeekdays}', field('crmMaxAgeWeekdays')));
    }
    const rendered = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const lines = read('demo/EXPECTED-BRIEF.md').split('\n');
    const fenceAt = lines.findIndex((l) => /^(```|~~~~)markdown$/.test(l));
    const fence = fenceAt < 0 ? null : lines[fenceAt].replace('markdown', '');
    const endAt = fence ? lines.indexOf(fence, fenceAt + 1) : -1;
    if (fenceAt < 0 || endAt < 0) throw new Error('demo/EXPECTED-BRIEF.md has no fenced brief');
    const expected = lines.slice(fenceAt + 1, endAt).join('\n');
    if (rendered !== expected) {
      const x = rendered.split('\n');
      const y = expected.split('\n');
      const k = x.findIndex((l, i) => l !== y[i]);
      fail(`line ${k + 1} of the brief differs: the cells give ${JSON.stringify(x[k])}, the file has ${JSON.stringify(y[k])}`);
    }
    return `${expected.split('\n').length} lines equal`;
  });

  section('shipped vectors: the demo workbook with each vector\'s data gives the engine\'s result', (fail) => {
    const counts = { OK: 0, REFUSE: 0 };
    for (const name of VECTORS) {
      const r = checkVector(demoBytes, oracle, file(`tests/vectors/${name}`));
      r.fails.forEach(fail);
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
    return `${VECTORS.length} vectors (${counts.OK} briefs, ${counts.REFUSE} refusals)`;
  });

  section('the skill\'s pin and the cell map', (fail) => {
    const hash = sha256(fs.readFileSync(file('docs/METHOD-IN-GROK.md')));
    if (!read('skills/META-ADS-BRIEF.md').includes(hash)) fail('skills/META-ADS-BRIEF.md does not pin the SHA-256 of docs/METHOD-IN-GROK.md');
    for (const p of textFiles.filter((x) => x.endsWith('.md'))) {
      for (const m of read(p).matchAll(/\b[0-9a-f]{64}\b/g)) if (m[0] !== hash) fail(`${p} names a SHA-256 that is not docs/METHOD-IN-GROK.md's`);
    }
    // Each label in METHOD-IN-GROK.md's cell map is in the workbook where the map says.
    const sheet = book.sheet('analysis');
    const val = (addr) => sheet.cell(addr)?.value;
    const method = read('docs/METHOD-IN-GROK.md').split('\n');
    const from = method.indexOf('### The cell map');
    let checked = 0;
    for (let i = from + 1; i < method.length && !method[i].startsWith('## '); i++) {
      const m = /^\| ([^|]+) \| (.+?) \| [^|]+ \|$/.exec(method[i]);
      if (!m || m[1] === 'Cell' || m[1].startsWith('---')) continue;
      const cells = [];
      for (const part of m[1].split(', ')) {
        const rg = /^([A-Z]+)(\d+) to ([A-Z]+)(\d+)$/.exec(part.trim());
        if (rg) for (let r = Number(rg[2]); r <= Number(rg[4]); r++) cells.push(`${rg[1]}${r}`);
        else if (/^[A-Z]+\d+$/.test(part.trim())) cells.push(part.trim());
      }
      const labels = [...m[2].matchAll(/`([^`]+)`/g)].map((x) => x[1]);
      let pairs = [];
      if (cells.length && labels.length === cells.length) pairs = cells.map((c, k) => [c, labels[k]]);
      else if (labels.length === 2 && m[2].includes('` to `') && cells.length > 2) pairs = [[cells[0], labels[0]], [cells[cells.length - 1], labels[1]]];
      for (const [c, label] of pairs) {
        const { r, c: col } = sm.parseAddr(c);
        const at = col === 2 && r !== 118 ? `A${r}` : c;
        if (val(at) !== label) fail(`the cell map says ${at} reads ${label}; the workbook has ${JSON.stringify(val(at))}`);
        checked++;
      }
    }
    for (let k = 1; k <= 20; k++) if (val(`A${118 + k}`) !== k) fail(`analysis!A${118 + k} is not the slot number ${k}`);
    if (checked < 40) fail(`only ${checked} cell-map labels were read; the map's layout changed`);
    return `pin ${hash.slice(0, 12)}..., ${checked} cell-map labels`;
  });

  const failed = sections.filter((x) => x.fails.length);
  console.log(failed.length
    ? `\nFAILED: ${failed.length} of ${sections.length} sections. Nothing here tested Grok Bot or Google Sheets.`
    : `\nAll ${sections.length} sections pass. Nothing here tested Grok Bot or Google Sheets: the live test in Grok, on a real Google Sheet, is still the proof (docs/VALIDATION.md).`);
  process.exitCode = failed.length ? 1 : 0;
}

// Run when started as a script (npm run check), not when a build tool imports checkVector. Paths are compared after
// resolving links, and without letter case where the file system ignores it (macOS, Windows).
const real = (p) => {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return path.resolve(p);
  }
};
const started = process.argv[1] ? real(process.argv[1]) : '';
const self = real(fileURLToPath(import.meta.url));
if (process.platform === 'linux' ? started === self : started.toLowerCase() === self.toLowerCase()) main();

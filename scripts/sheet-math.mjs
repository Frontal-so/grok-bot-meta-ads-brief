// Reads an .xlsx with Node's own modules and computes its formulas the way a spreadsheet does, for the
// functions the demo workbook uses. It is a check tool, not Google Sheets: Google computes the values the
// Bot reads, and the live test compares them. Where Google's behaviour is not documented, this file takes
// the cautious reading and says so in a comment.
import zlib from 'node:zlib';

// ---------- ZIP ----------

/** Every entry of a ZIP archive: name -> { data, method, external attributes }. Refuses what it cannot read. */
export function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('not a ZIP archive');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad ZIP central directory');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const external = buf.readUInt32LE(p + 38);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`bad ZIP local header for ${name}`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    let data;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = zlib.inflateRawSync(raw, { maxOutputLength: 64 * 1024 * 1024 });
    else throw new Error(`ZIP entry ${name}: compression method ${method} is not read here`);
    if (data.length !== usize) throw new Error(`ZIP entry ${name}: size differs from its header`);
    if (entries.has(name)) throw new Error(`ZIP entry ${name} appears twice`);
    entries.set(name, { data, method, external });
  }
  return entries;
}

// ---------- XML ----------

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const unxml = (s) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (m, e) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITY[e],
  );
export const attrs = (s) => {
  const o = {};
  for (const m of s.matchAll(/([\w:.-]+)="([^"]*)"/g)) o[m[1]] = unxml(m[2]);
  return o;
};
const runs = (xml) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)].map((m) => unxml(m[1] ?? '')).join('');

// ---------- addresses ----------

export const colNum = (letters) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export const colName = (n) => {
  let s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const KEY = (r, c) => r * 20000 + c;
export function parseAddr(a) {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(a);
  if (!m) throw new Error(`bad cell address ${a}`);
  return { r: Number(m[2]), c: colNum(m[1]) };
}

// ---------- workbook ----------

/** The workbook's sheets in order, each with its cells (value, type, formula text, array flag). */
export function readWorkbook(buf) {
  const zip = readZip(buf);
  const text = (n) => (zip.has(n) ? zip.get(n).data.toString('utf8') : null);
  const wb = text('xl/workbook.xml');
  const rels = text('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('not a workbook: xl/workbook.xml or its relationships are missing');
  const target = {};
  for (const m of rels.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const a = attrs(m[1]);
    target[a.Id] = a.Target;
  }
  const shared = [];
  const ss = text('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(runs(m[1]));
  const sheets = [];
  for (const m of wb.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const a = attrs(m[1]);
    const t = target[a['r:id']];
    if (!t) throw new Error(`sheet ${a.name} has no part`);
    const part = t.startsWith('/') ? t.slice(1) : `xl/${t}`;
    const xml = text(part);
    if (xml === null) throw new Error(`sheet ${a.name}: ${part} is missing`);
    sheets.push({ name: a.name, state: a.state || 'visible', part, ...parseCells(xml, shared) });
  }
  return { zip, sheets, sheet: (name) => sheets.find((s) => s.name === name) };
}

function parseCells(xml, shared) {
  const cells = new Map();
  let maxRow = 0;
  let maxCol = 0;
  for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const a = attrs(m[1]);
    const body = m[2] || '';
    const { r, c } = parseAddr(a.r);
    const type = a.t || 'n';
    const cell = { addr: a.r, r, c, type, style: a.s };
    const f = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(body);
    if (f) {
      const fa = attrs(f[1]);
      cell.formula = unxml(f[2] || '');
      cell.array = fa.t === 'array';
      cell.formulaAttrs = fa;
    }
    const v = /<v>([\s\S]*?)<\/v>/.exec(body);
    let value = null;
    if (type === 'inlineStr') value = runs(body);
    else if (v) {
      const raw = unxml(v[1]);
      if (type === 's') value = shared[Number(raw)];
      else if (type === 'str') value = raw;
      else if (type === 'b') value = raw === '1';
      else if (type === 'e') value = new SheetError(raw);
      else value = raw === '' ? null : Number(raw);
    }
    cell.value = value;
    cells.set(KEY(r, c), cell);
    if (r > maxRow) maxRow = r;
    if (c > maxCol) maxCol = c;
  }
  return { cells, maxRow, maxCol, cell: (addr) => { const { r, c } = parseAddr(addr); return cells.get(KEY(r, c)); } };
}

// ---------- values ----------

export class SheetError {
  constructor(code) {
    this.code = code;
  }
  toString() {
    return this.code;
  }
}
const ERR = (code) => new SheetError(code);
const isErr = (v) => v instanceof SheetError;
const BLANK = null; // an empty cell
class Ref {
  constructor(sheet, r1, c1, r2, c2) {
    Object.assign(this, { sheet, r1, c1, r2, c2 });
  }
  get single() {
    return this.r1 === this.r2 && this.c1 === this.c2;
  }
  get id() {
    return `${this.sheet}!${this.r1},${this.c1}:${this.r2},${this.c2}`;
  }
}
class Arr {
  constructor(rows) {
    this.rows = rows;
  }
  map(f) {
    return new Arr(this.rows.map((row) => row.map(f)));
  }
}

/** Number to text as a spreadsheet writes it in a formula: at most 15 significant digits. */
export function numText(n) {
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  const [mant, exp] = n.toPrecision(15).split('e');
  const m = mant.includes('.') ? mant.replace(/\.?0+$/, '') : mant;
  if (exp === undefined) return m;
  const e = Number(exp);
  if (e >= -9 && e < 15) return String(Number(n.toPrecision(15)));
  return `${m.toUpperCase()}E${e < 0 ? '-' : '+'}${String(Math.abs(e)).padStart(2, '0')}`;
}
const NUMERIC_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
function toNum(v) {
  if (isErr(v)) return v;
  if (v === BLANK) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const t = v.trim();
  if (t === '') return 0; // Google Sheets reads "" as 0 in arithmetic
  return NUMERIC_TEXT.test(t) ? Number(t) : ERR('#VALUE!');
}
function toText(v) {
  if (isErr(v)) return v;
  if (v === BLANK) return '';
  if (typeof v === 'number') return numText(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return v;
}
function toBool(v) {
  if (isErr(v)) return v;
  if (v === BLANK) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const t = v.trim().toUpperCase();
  return t === 'TRUE' ? true : t === 'FALSE' ? false : ERR('#VALUE!');
}
/** Spreadsheet comparison: numbers before text before logical values; text compares without regard to case. */
function compare(a, b) {
  if (a === BLANK) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
  if (b === BLANK) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
  const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === 'string') {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  const x = Number(a);
  const y = Number(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Round half away from zero on the number's 15-digit decimal form, to d decimals (d >= 0). Returns the digits as text. */
function decimalRound(x, d, up = false) {
  const neg = x < 0;
  const [mant, exp = '0'] = Math.abs(x).toPrecision(15).split('e');
  const [ip, fp = ''] = mant.split('.');
  let digits = ip + fp;
  let point = ip.length + Number(exp);
  if (point < 0) {
    digits = '0'.repeat(-point) + digits;
    point = 0;
  }
  if (digits.length < point + d) digits += '0'.repeat(point + d - digits.length);
  const keep = digits.slice(0, point + d);
  const rest = digits.slice(point + d);
  const bump = up ? /[1-9]/.test(rest) : rest.length > 0 && rest[0] >= '5';
  let n = BigInt(keep || '0') + (bump ? 1n : 0n);
  let s = n.toString().padStart(d + 1, '0');
  const whole = s.slice(0, s.length - d).replace(/^0+(?=\d)/, '');
  const frac = d ? s.slice(s.length - d) : '';
  return { neg: neg && n !== 0n, whole, frac };
}
const roundNum = (x, d, up = false) => {
  const { neg, whole, frac } = decimalRound(x, d, up);
  return (neg ? -1 : 1) * Number(frac ? `${whole}.${frac}` : whole);
};
function textFormat(x, fmt) {
  const d = { '#,##0.00': 2, '#,##0': 0 }[fmt];
  if (d === undefined) throw new Error(`TEXT format ${fmt} is not read here`);
  const { neg, whole, frac } = decimalRound(x, d);
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + grouped + (d ? `.${frac}` : '');
}

// ---------- dates (serial 0 is 1899-12-30, as in Google Sheets) ----------

const EPOCH = Date.UTC(1899, 11, 30);
function dateSerial(y, m, d) {
  y = Math.trunc(y);
  if (y >= 0 && y < 1900) y += 1900;
  if (y < 0 || y > 9999) return ERR('#NUM!');
  const t = new Date(0);
  t.setUTCFullYear(y, Math.trunc(m) - 1, Math.trunc(d));
  t.setUTCHours(0, 0, 0, 0);
  return Math.round((t.getTime() - EPOCH) / 86400000);
}
const serialDate = (s) => new Date(EPOCH + Math.floor(s) * 86400000);

// ---------- the chi-squared quantile, by the regularized incomplete gamma function ----------

function logGamma(x) {
  // Lanczos approximation (g = 7, n = 9).
  const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  x -= 1;
  let a = g[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += g[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
/** P(a, x), the regularized lower incomplete gamma function (series below a + 1, continued fraction above). */
export function gammaP(a, x) {
  if (x <= 0) return 0;
  const lead = a * Math.log(x) - x - logGamma(a);
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 100000; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-17) break;
    }
    return sum * Math.exp(lead);
  }
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 100000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-17) break;
  }
  return 1 - Math.exp(lead) * h;
}
/** CHISQ.INV(p, df): the x where the chi-squared distribution with df degrees of freedom reaches probability p. */
export function chisqInv(p, df) {
  if (!(p >= 0 && p < 1) || !(df >= 1)) return ERR('#NUM!');
  df = Math.trunc(df);
  if (p === 0) return 0;
  const a = df / 2;
  const F = (x) => gammaP(a, x / 2);
  let lo = 0;
  let hi = Math.max(1, df);
  while (F(hi) < p) {
    lo = hi;
    hi *= 2;
  }
  for (let i = 0; i < 400 && hi - lo > 1e-15 * hi; i++) {
    const mid = (lo + hi) / 2;
    if (F(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---------- formula parser ----------

const TOKEN = /\s+|"((?:[^"]|"")*)"|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)|((?:_xlfn\.)?[A-Za-z][A-Za-z0-9.]*)(?=\()|(?:([A-Za-z_][A-Za-z0-9_]*)!)?(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3})(?![A-Za-z0-9_(])|(TRUE|FALSE)(?![A-Za-z0-9_.(])|(<=|>=|<>|[-+*\/^&=<>(),%])/y;

function tokenize(src) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(src);
    if (!m || m.index !== at) throw new Error(`cannot read the formula at "${src.slice(at, at + 30)}"`);
    if (m[1] !== undefined) out.push({ k: 'str', v: m[1].replace(/""/g, '"') });
    else if (m[2] !== undefined) out.push({ k: 'num', v: Number(m[2]) });
    else if (m[3] !== undefined) out.push({ k: 'fn', v: m[3].replace(/^_xlfn\./, '').toUpperCase() });
    else if (m[5] !== undefined) out.push({ k: 'ref', sheet: m[4], v: m[5] });
    else if (m[6] !== undefined) out.push({ k: 'bool', v: m[6] === 'TRUE' });
    else if (m[7] !== undefined) out.push({ k: 'op', v: m[7] });
  }
  return out;
}

const BINARY = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

export function parseFormula(src) {
  const toks = tokenize(src);
  let i = 0;
  const peek = () => toks[i];
  const take = (k, v) => {
    const t = toks[i];
    if (!t || t.k !== k || (v !== undefined && t.v !== v)) throw new Error(`formula: expected ${v ?? k} at token ${i} of ${src.slice(0, 80)}`);
    i++;
    return t;
  };
  function expr(min) {
    let left = unary();
    for (;;) {
      const t = peek();
      if (!t || t.k !== 'op' || !(t.v in BINARY) || BINARY[t.v] < min) return left;
      i++;
      const prec = BINARY[t.v];
      left = { k: 'bin', op: t.v, a: left, b: expr(prec + 1) };
    }
  }
  function unary() {
    const t = peek();
    if (t && t.k === 'op' && (t.v === '-' || t.v === '+')) {
      i++;
      const a = unary();
      return t.v === '-' ? { k: 'neg', a } : a;
    }
    let p = primary();
    while (peek() && peek().k === 'op' && peek().v === '%') {
      i++;
      p = { k: 'bin', op: '/', a: p, b: { k: 'num', v: 100 } };
    }
    return p;
  }
  function primary() {
    const t = peek();
    if (!t) throw new Error(`formula ends early: ${src.slice(0, 80)}`);
    if (t.k === 'num' || t.k === 'str' || t.k === 'bool') {
      i++;
      return t;
    }
    if (t.k === 'ref') {
      i++;
      return t;
    }
    if (t.k === 'fn') {
      i++;
      take('op', '(');
      const args = [];
      if (!(peek() && peek().k === 'op' && peek().v === ')')) {
        for (;;) {
          args.push(expr(1));
          if (peek() && peek().k === 'op' && peek().v === ',') {
            i++;
            continue;
          }
          break;
        }
      }
      take('op', ')');
      return { k: 'call', fn: t.v, args };
    }
    if (t.k === 'op' && t.v === '(') {
      i++;
      const e = expr(1);
      take('op', ')');
      return e;
    }
    throw new Error(`formula: unexpected ${t.v} in ${src.slice(0, 80)}`);
  }
  const ast = expr(1);
  if (i !== toks.length) throw new Error(`formula: unread text after token ${i} in ${src.slice(0, 80)}`);
  return ast;
}

/** Every function name a formula calls. */
export function functionsIn(src) {
  return [...new Set(tokenize(src).filter((t) => t.k === 'fn').map((t) => t.v))];
}

// ---------- evaluation ----------

const IN_PROGRESS = Symbol('in progress');

/** Wildcard text match as spreadsheet lookups do it: * any run, ? one character, ~ escapes; no regard to case. */
const wildcardCache = new Map();
function textMatcher(pattern) {
  let m = wildcardCache.get(pattern);
  if (m) return m;
  if (!/[*?~]/.test(pattern)) {
    const low = pattern.toLowerCase();
    m = (v) => v.toLowerCase() === low;
  } else {
    let re = '';
    for (let k = 0; k < pattern.length; k++) {
      const ch = pattern[k];
      if (ch === '~' && k + 1 < pattern.length && '*?~'.includes(pattern[k + 1])) re += '\\' + pattern[++k];
      else if (ch === '*') re += '[\\s\\S]*';
      else if (ch === '?') re += '[\\s\\S]';
      else re += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    const rx = new RegExp(`^${re}$`, 'i');
    m = (v) => rx.test(v);
  }
  wildcardCache.set(pattern, m);
  return m;
}

/** A criterion of SUMIFS, COUNTIFS or COUNTIF, as a test on one cell value. */
function criterion(c) {
  if (isErr(c)) return () => false;
  if (typeof c === 'number' || typeof c === 'boolean') return (v) => typeof v === typeof c && v === c;
  if (c === BLANK) return (v) => v === BLANK || v === '';
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(c);
  const op = m[1] || '=';
  const rest = m[2];
  if (NUMERIC_TEXT.test(rest.trim())) {
    const n = Number(rest.trim());
    const test = { '=': (x) => x === n, '<>': (x) => x !== n, '<': (x) => x < n, '>': (x) => x > n, '<=': (x) => x <= n, '>=': (x) => x >= n }[op];
    return op === '<>' ? (v) => typeof v !== 'number' || test(v) : (v) => typeof v === 'number' && test(v);
  }
  if (op === '=' || op === '<>') {
    const match = rest === '' ? (v) => v === BLANK || v === '' : (v) => typeof v === 'string' && textMatcher(rest)(v);
    return op === '=' ? match : (v) => !match(v);
  }
  throw new Error(`criterion ${c} is not read here`);
}

export class Evaluator {
  constructor(book) {
    this.book = book;
    this.memo = new Map();
    this.asts = new Map();
    this.indexes = new Map();
  }

  /** The value of one cell, computed once. */
  get(sheetName, addr) {
    const { r, c } = parseAddr(addr);
    return this.cell(sheetName, r, c);
  }

  cell(sheetName, r, c) {
    const sheet = this.book.sheet(sheetName);
    if (!sheet) return ERR('#REF!');
    const key = `${sheetName}!${KEY(r, c)}`;
    if (this.memo.has(key)) {
      const v = this.memo.get(key);
      return v === IN_PROGRESS ? ERR('#CIRCULAR!') : v;
    }
    const cell = sheet.cells.get(KEY(r, c));
    if (!cell) return BLANK;
    if (cell.formula === undefined) return cell.value;
    this.memo.set(key, IN_PROGRESS);
    let ast = this.asts.get(cell.formula);
    if (!ast) {
      ast = parseFormula(cell.formula);
      this.asts.set(cell.formula, ast);
    }
    const ctx = { sheet: sheetName, r, c, array: cell.array };
    let v = this.value(ast, ctx);
    if (v instanceof Arr) v = v.rows[0][0];
    if (v === BLANK) v = 0;
    this.memo.set(key, v);
    return v;
  }

  ref(t, ctx) {
    const sheetName = t.sheet || ctx.sheet;
    const sheet = this.book.sheet(sheetName);
    if (!sheet) return ERR('#REF!');
    const parts = t.v.replace(/\$/g, '').split(':');
    if (parts.length === 2 && /^[A-Z]+$/.test(parts[0])) {
      return new Ref(sheetName, 1, colNum(parts[0]), Math.max(1, sheet.maxRow), colNum(parts[1]));
    }
    const a = parseAddr(parts[0]);
    const b = parts[1] ? parseAddr(parts[1]) : a;
    return new Ref(sheetName, Math.min(a.r, b.r), Math.min(a.c, b.c), Math.max(a.r, b.r), Math.max(a.c, b.c));
  }

  /** A node's value: a Ref stays a Ref (for the functions that take ranges). */
  raw(node, ctx) {
    switch (node.k) {
      case 'num':
      case 'str':
      case 'bool':
        return node.v;
      case 'ref':
        return this.ref(node, ctx);
      case 'neg':
        return this.lift([this.value(node.a, ctx)], (x) => {
          const n = toNum(x);
          return isErr(n) ? n : -n;
        });
      case 'bin':
        return this.binary(node, ctx);
      case 'call':
        return this.call(node, ctx);
      default:
        throw new Error(`unknown node ${node.k}`);
    }
  }

  /** A node's value with ranges read: one cell gives its value; a range gives an array inside an array formula. */
  value(node, ctx) {
    const v = this.raw(node, ctx);
    return v instanceof Ref ? this.deref(v, ctx) : v;
  }

  deref(ref, ctx) {
    if (ref.single) return this.cell(ref.sheet, ref.r1, ref.c1);
    if (!ctx.array) return ERR('#VALUE!');
    return new Arr(this.grid(ref));
  }

  grid(ref) {
    const rows = [];
    for (let r = ref.r1; r <= ref.r2; r++) {
      const row = [];
      for (let c = ref.c1; c <= ref.c2; c++) row.push(this.cell(ref.sheet, r, c));
      rows.push(row);
    }
    return rows;
  }

  /** Every value in the arguments, ranges and arrays flattened, with a flag saying whether it came from a range or array. */
  flat(args) {
    const out = [];
    for (const a of args) {
      if (a instanceof Ref) for (const row of this.grid(a)) for (const v of row) out.push([v, true]);
      else if (a instanceof Arr) for (const row of a.rows) for (const v of row) out.push([v, true]);
      else out.push([a, false]);
    }
    return out;
  }

  /** Apply f element by element when any argument is an array (array formulas), else once. */
  lift(args, f) {
    const arr = args.find((a) => a instanceof Arr);
    if (!arr) return f(...args);
    const h = arr.rows.length;
    const w = arr.rows[0].length;
    const at = (a, r, c) => {
      if (!(a instanceof Arr)) return a;
      const rr = a.rows.length === 1 ? 0 : r;
      const cc = a.rows[0].length === 1 ? 0 : c;
      return rr < a.rows.length && cc < a.rows[0].length ? a.rows[rr][cc] : ERR('#N/A');
    };
    const rows = [];
    for (let r = 0; r < h; r++) {
      const row = [];
      for (let c = 0; c < w; c++) row.push(f(...args.map((a) => at(a, r, c))));
      rows.push(row);
    }
    return new Arr(rows);
  }

  binary(node, ctx) {
    const a = this.value(node.a, ctx);
    const b = this.value(node.b, ctx);
    const op = node.op;
    return this.lift([a, b], (x, y) => {
      if (isErr(x)) return x;
      if (isErr(y)) return y;
      if (op === '&') return toText(x) + toText(y);
      if (BINARY[op] === 1) {
        const k = compare(x, y);
        return { '=': k === 0, '<>': k !== 0, '<': k < 0, '>': k > 0, '<=': k <= 0, '>=': k >= 0 }[op];
      }
      const p = toNum(x);
      const q = toNum(y);
      if (isErr(p)) return p;
      if (isErr(q)) return q;
      if (op === '+') return p + q;
      if (op === '-') return p - q;
      if (op === '*') return p * q;
      if (op === '/') return q === 0 ? ERR('#DIV/0!') : p / q;
      if (op === '^') return p ** q;
      throw new Error(`operator ${op}`);
    });
  }

  call(node, ctx) {
    const fn = node.fn;
    const A = node.args;
    const val = (k) => this.value(A[k], ctx);
    const raw = (k) => this.raw(A[k], ctx);
    const scalarFn = (f) => this.lift(A.map((_, k) => val(k)), f);
    const text = (f) => scalarFn((...xs) => {
      const e = xs.find(isErr);
      return e || f(...xs);
    });
    switch (fn) {
      case 'IF': {
        const c = val(0);
        if (c instanceof Arr) {
          const t = A.length > 1 ? val(1) : true;
          const f = A.length > 2 ? val(2) : false;
          return this.lift([c, t, f], (x, y, z) => {
            const b = toBool(x);
            return isErr(b) ? b : b ? y : z;
          });
        }
        const b = toBool(c);
        if (isErr(b)) return b;
        if (b) return A.length > 1 ? val(1) : true;
        return A.length > 2 ? val(2) : false;
      }
      case 'IFERROR': {
        const v = val(0);
        if (v instanceof Arr) {
          const alt = val(1);
          return this.lift([v, alt], (x, y) => (isErr(x) ? y : x));
        }
        return isErr(v) ? val(1) : v;
      }
      case 'AND':
      case 'OR': {
        const vals = [];
        for (let k = 0; k < A.length; k++) {
          const r = raw(k);
          for (const [v, fromRange] of this.flat([r instanceof Ref && r.single ? this.cell(r.sheet, r.r1, r.c1) : r])) {
            if (isErr(v)) return v;
            if (fromRange && (typeof v === 'string' || v === BLANK)) continue;
            const b = toBool(v);
            if (isErr(b)) return b;
            vals.push(b);
          }
        }
        if (!vals.length) return ERR('#VALUE!');
        return fn === 'AND' ? vals.every(Boolean) : vals.some(Boolean);
      }
      case 'NOT':
        return scalarFn((x) => {
          const b = toBool(x);
          return isErr(b) ? b : !b;
        });
      case 'ISNUMBER':
        return scalarFn((x) => typeof x === 'number');
      case 'ISERROR':
        return scalarFn((x) => isErr(x));
      case 'LEN':
        return text((x) => toText(x).length);
      case 'LOWER':
        return text((x) => toText(x).toLowerCase());
      case 'TRIM':
        return text((x) => toText(x).replace(/ +/g, ' ').replace(/^ | $/g, ''));
      case 'EXACT':
        return text((x, y) => toText(x) === toText(y));
      case 'LEFT':
        return text((s, n = 1) => toText(s).slice(0, Math.max(0, Math.trunc(toNum(n)))));
      case 'RIGHT':
        return text((s, n = 1) => {
          const t = toText(s);
          const k = Math.max(0, Math.trunc(toNum(n)));
          return k === 0 ? '' : t.slice(-k);
        });
      case 'MID':
        return text((s, start, n) => {
          const a = Math.trunc(toNum(start));
          const b = Math.trunc(toNum(n));
          if (a < 1 || b < 0) return ERR('#VALUE!');
          return toText(s).slice(a - 1, a - 1 + b);
        });
      case 'SUBSTITUTE':
        return text((s, from, to) => {
          const f = toText(from);
          return f === '' ? toText(s) : toText(s).split(f).join(toText(to));
        });
      case 'FIND':
        return text((needle, hay, start = 1) => {
          const h = toText(hay);
          const s = Math.trunc(toNum(start));
          if (!(s >= 1 && s <= h.length + 1)) return ERR('#VALUE!');
          const k = h.indexOf(toText(needle), s - 1);
          return k < 0 ? ERR('#VALUE!') : k + 1;
        });
      case 'CHAR':
        return text((x) => {
          const n = Math.trunc(toNum(x));
          return n >= 1 && n <= 0x10ffff ? String.fromCodePoint(n) : ERR('#VALUE!');
        });
      case 'ABS':
        return text((x) => {
          const n = toNum(x);
          return isErr(n) ? n : Math.abs(n);
        });
      case 'ISFORMULA': {
        // True when the referenced cell holds a formula (the settings and snapshot cells must hold typed values).
        const r = raw(0);
        if (!(r instanceof Ref)) return ERR('#N/A');
        const sheet = this.book.sheet(r.sheet);
        const cell = sheet && sheet.cells.get(KEY(r.r1, r.c1));
        return Boolean(cell && cell.formula !== undefined);
      }
      case 'CODE':
        return text((s) => {
          const t = toText(s);
          return t === '' ? ERR('#VALUE!') : t.codePointAt(0);
        });
      case 'VALUE':
        return text((x) => {
          if (typeof x === 'number') return x;
          if (typeof x === 'boolean') return ERR('#VALUE!');
          // Google Sheets also reads dates, times, percentages and currency here; the workbook only gives it digits.
          return toNum(x === BLANK ? '' : x);
        });
      case 'YEAR':
      case 'MONTH':
      case 'DAY':
        return text((x) => {
          const n = toNum(x);
          if (isErr(n)) return n;
          if (n < 0) return ERR('#NUM!');
          const d = serialDate(n);
          return fn === 'YEAR' ? d.getUTCFullYear() : fn === 'MONTH' ? d.getUTCMonth() + 1 : d.getUTCDate();
        });
      case 'DATE':
        return text((y, m, d) => {
          const [a, b, c] = [toNum(y), toNum(m), toNum(d)];
          const e = [a, b, c].find(isErr);
          return e || dateSerial(a, b, c);
        });
      case 'ROUND':
      case 'ROUNDUP':
        return text((x, d) => {
          const [a, b] = [toNum(x), toNum(d)];
          const e = [a, b].find(isErr);
          if (e) return e;
          if (b < 0) throw new Error(`${fn} with negative places is not read here`);
          return roundNum(a, Math.trunc(b), fn === 'ROUNDUP');
        });
      case 'INT':
        return text((x) => {
          const n = toNum(x);
          return isErr(n) ? n : Math.floor(n);
        });
      case 'TEXT':
        return text((x, f) => {
          const n = toNum(x);
          return isErr(n) ? n : textFormat(n, toText(f));
        });
      case 'CHISQ.INV':
        return text((p, df) => {
          const [a, b] = [toNum(p), toNum(df)];
          const e = [a, b].find(isErr);
          return e || chisqInv(a, b);
        });
      case 'ROW':
        if (A.length) throw new Error('ROW with an argument is not read here');
        return ctx.r;
      case 'ROWS': {
        const r = raw(0);
        if (!(r instanceof Ref)) throw new Error('ROWS without a range is not read here');
        return r.r2 - r.r1 + 1;
      }
      case 'SUM':
      case 'MIN':
      case 'MAX':
      case 'COUNT':
      case 'COUNTA': {
        const nums = [];
        let counta = 0;
        for (const [v, fromRange] of this.flat(A.map((_, k) => raw(k)))) {
          if (fn === 'COUNTA') {
            if (v !== BLANK) counta++;
            continue;
          }
          if (isErr(v)) {
            if (fn === 'COUNT') continue;
            return v;
          }
          if (typeof v === 'number') nums.push(v);
          else if (!fromRange && fn !== 'COUNT') {
            const n = toNum(v);
            if (isErr(n)) return n;
            nums.push(n);
          }
        }
        if (fn === 'COUNTA') return counta;
        if (fn === 'COUNT') return nums.length;
        if (fn === 'SUM') return nums.reduce((s, x) => s + x, 0);
        if (!nums.length) return 0;
        return fn === 'MIN' ? Math.min(...nums) : Math.max(...nums);
      }
      case 'SMALL': {
        const r = raw(0);
        const k = toNum(val(1));
        if (isErr(k)) return k;
        const nums = [];
        for (const [v] of this.flat([r])) {
          if (isErr(v)) return v;
          if (typeof v === 'number') nums.push(v);
        }
        nums.sort((x, y) => x - y);
        const n = Math.ceil(k);
        return n >= 1 && n <= nums.length ? nums[n - 1] : ERR('#NUM!');
      }
      case 'SUMIFS':
      case 'COUNTIFS':
      case 'COUNTIF': {
        const sumRef = fn === 'SUMIFS' ? raw(0) : null;
        const pairs = [];
        for (let k = fn === 'SUMIFS' ? 1 : 0; k < A.length; k += 2) {
          const r = raw(k);
          if (!(r instanceof Ref)) return ERR('#VALUE!');
          pairs.push([this.grid(r).flat(), criterion(val(k + 1))]);
        }
        const len = pairs[0][0].length;
        if (pairs.some(([cells]) => cells.length !== len)) return ERR('#VALUE!');
        const sums = sumRef ? this.grid(sumRef).flat() : null;
        if (sums && sums.length !== len) return ERR('#VALUE!');
        let total = 0;
        for (let k = 0; k < len; k++) {
          if (!pairs.every(([cells, test]) => test(cells[k]))) continue;
          if (sums) {
            if (isErr(sums[k])) return sums[k];
            if (typeof sums[k] === 'number') total += sums[k];
          } else total++;
        }
        return total;
      }
      case 'MATCH': {
        const x = val(0);
        if (isErr(x)) return x;
        const r = raw(1);
        if (!(r instanceof Ref)) return ERR('#N/A');
        if (A.length < 3 || toNum(val(2)) !== 0) throw new Error('MATCH is read here only with match type 0');
        const cells = this.grid(r).flat();
        if (typeof x === 'string' && !/[*?~]/.test(x)) {
          let index = this.indexes.get(r.id);
          if (!index) {
            index = new Map();
            cells.forEach((v, k) => {
              if (typeof v === 'string') {
                const low = v.toLowerCase();
                if (!index.has(low)) index.set(low, k + 1);
              }
            });
            this.indexes.set(r.id, index);
          }
          return index.get(x.toLowerCase()) ?? ERR('#N/A');
        }
        const test = typeof x === 'string' ? (v) => typeof v === 'string' && textMatcher(x)(v) : (v) => typeof v === typeof x && v === x;
        const k = cells.findIndex(test);
        return k < 0 ? ERR('#N/A') : k + 1;
      }
      case 'INDEX': {
        const r = raw(0);
        if (!(r instanceof Ref)) return ERR('#VALUE!');
        const row = toNum(val(1));
        const col = A.length > 2 ? toNum(val(2)) : 1;
        if (isErr(row)) return row;
        if (isErr(col)) return col;
        const rr = r.r1 + Math.trunc(row) - 1;
        const cc = r.c1 + Math.trunc(col) - 1;
        if (row < 1 || col < 1 || rr > r.r2 || cc > r.c2) return ERR('#REF!');
        return this.cell(r.sheet, rr, cc);
      }
      default:
        throw new Error(`function ${fn} is not read here`);
    }
  }
}

/** The functions this evaluator computes; a formula calling anything else fails the check. */
export const FUNCTIONS = ['IF', 'IFERROR', 'AND', 'OR', 'NOT', 'ISNUMBER', 'ISERROR', 'LEN', 'LOWER', 'TRIM', 'EXACT', 'LEFT', 'RIGHT', 'MID', 'SUBSTITUTE', 'FIND', 'CODE', 'CHAR', 'ABS', 'ISFORMULA', 'VALUE', 'YEAR', 'MONTH', 'DAY', 'DATE', 'ROUND', 'ROUNDUP', 'INT', 'TEXT', 'CHISQ.INV', 'ROW', 'ROWS', 'SUM', 'MIN', 'MAX', 'COUNT', 'COUNTA', 'SMALL', 'SUMIFS', 'COUNTIFS', 'COUNTIF', 'MATCH', 'INDEX'];

/** The analysis tab as label -> value for column B, and the campaign table as rows of named fields. */
export function readAnalysis(ev) {
  const sheet = ev.book.sheet('analysis');
  const labels = new Map();
  let header = null;
  for (let r = 1; r <= sheet.maxRow; r++) {
    const a = ev.cell('analysis', r, 1);
    if (a === 'slot' && ev.cell('analysis', r, 2) === 'row') header = r;
    if (typeof a === 'string' && a && !labels.has(a)) labels.set(a, r);
  }
  const at = (label, col = 2) => {
    const r = labels.get(label);
    if (!r) throw new Error(`the analysis tab has no row labelled ${label}`);
    return ev.cell('analysis', r, col);
  };
  const campaigns = [];
  if (header) {
    const names = [];
    for (let c = 1; c <= sheet.maxCol; c++) {
      const h = ev.cell('analysis', header, c);
      if (typeof h === 'string' && h) names.push([c, h]);
    }
    for (let r = header + 1; ; r++) {
      const slot = ev.cell('analysis', r, 1);
      if (typeof slot !== 'number') break;
      const row = {};
      for (const [c, h] of names) row[h] = ev.cell('analysis', r, c);
      campaigns.push(row);
    }
  }
  return { labels, at, campaigns, header };
}

// ---------- a data set in the demo workbook ----------

/** CSV text to rows of fields, read as Python's csv module reads a file opened with newline='': a quote opens a
 * field only at its start, a doubled quote inside one is a quote, quoted fields may hold commas and line breaks,
 * an empty line is an empty row, and a final line break ends the last row. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let begun = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (ch === '"' && field === '') {
      quoted = true;
      begun = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      begun = true;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      if (begun || field !== '') row.push(field);
      rows.push(row);
      row = [];
      field = '';
      begun = false;
    } else {
      field += ch;
      begun = true;
    }
  }
  if (quoted) throw new Error('CSV: a quoted field is not closed');
  if (begun || field !== '') {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// The column kinds the demo workbook's builder uses when a data set is written with typed numbers, dates or IDs.
const KINDS = {
  meta: { 1: 'id', 2: 'id', 4: 'date', 7: 'num', 8: 'num', 9: 'num', 10: 'num' },
  crm: { 1: 'id', 2: 'id', 4: 'date', 5: 'date' },
  snapshot: { 2: 'date', 4: 'date', 5: 'date' },
};

function dataCell(v, kind, { typed = false, typedIds = false } = {}) {
  const text = { type: 'inlineStr', value: v };
  if (v === '' || !kind) return text;
  if (kind === 'num' && typed) {
    const n = Number(v);
    return /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(v) && Number.isFinite(n) ? { type: 'n', value: n } : text;
  }
  if (kind === 'date' && typed) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return text;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return text;
    return { type: 'n', value: (t - Date.UTC(1899, 11, 30)) / 86400000 };
  }
  if (kind === 'id' && typedIds && /^\d+$/.test(v)) return { type: 'n', value: Number(v) };
  return text;
}

const DEFAULTS = { confidence: 0.8, conversionLagDays: 14, minCrmMatchRate: 0.8, minCrmToMetaRate: 0.8 };

// The settings block of the analysis tab: column-A label -> the profile field it holds.
const SETTINGS = [
  ['accountId', 'accountId'],
  ['currency', 'currency'],
  ['timezone', 'timezone'],
  ['rules.targetCostPerQualified', 'targetCostPerQualified'],
  ['rules.confidence', 'confidence'],
  ['rules.conversionLagDays', 'conversionLagDays'],
  ['rules.minCrmMatchRate', 'minCrmMatchRate'],
  ['rules.minCrmToMetaRate', 'minCrmToMetaRate'],
  ['qualifiedStages (B to I, one per cell)', 'qualifiedStages'],
  ['analysisFrom', 'analysisFrom'],
  ['analysisTo', 'analysisTo'],
];

/**
 * Put a data set into a workbook read by readWorkbook: the rows of meta, crm and snapshot (header row included)
 * replace those tabs' cells, and the settings replace column B (stages: B to I) of the analysis tab's settings
 * block. Cells are written as the demo workbook's builder writes them: every data field as text, unless the data
 * set is marked typed (numbers and dates) or typedIds; a setting as its JSON type (a number stays a number), an
 * empty or missing setting as no cell, and every listed stage as text. The formulas are untouched, so a new Evaluator computes the same shipped
 * formulas on the new data.
 */
export function withData(book, data, settings, opts = {}) {
  for (const name of ['meta', 'crm', 'snapshot']) {
    const sheet = book.sheet(name);
    if (!sheet) throw new Error(`the workbook has no ${name} tab`);
    sheet.cells.clear();
    sheet.maxRow = 0;
    sheet.maxCol = 0;
    data[name].forEach((row, i) => {
      row.forEach((v, j) => {
        const [r, c] = [i + 1, j + 1];
        const cell = i === 0 ? { type: 'inlineStr', value: v } : dataCell(v, KINDS[name][c], opts);
        sheet.cells.set(KEY(r, c), { addr: `${colName(c)}${r}`, r, c, ...cell });
        sheet.maxRow = Math.max(sheet.maxRow, r);
        sheet.maxCol = Math.max(sheet.maxCol, c);
      });
    });
  }
  const an = book.sheet('analysis');
  const rowOf = new Map();
  for (const cell of an.cells.values()) if (cell.c === 1 && typeof cell.value === 'string' && !rowOf.has(cell.value)) rowOf.set(cell.value, cell.r);
  for (const [label, key] of SETTINGS) {
    const r = rowOf.get(label);
    if (!r) throw new Error(`the analysis tab has no setting labelled ${label}`);
    const cols = key === 'qualifiedStages' ? [2, 3, 4, 5, 6, 7, 8, 9] : [2];
    for (const c of cols) {
      if (an.cells.get(KEY(r, c))?.formula !== undefined) throw new Error(`analysis ${colName(c)}${r} holds a formula, not a setting`);
      an.cells.delete(KEY(r, c));
    }
    // A setting missing from the data set takes the builder's default (METHOD.md section 9's).
    const given = key in settings ? settings[key] : DEFAULTS[key];
    const values = key === 'qualifiedStages' ? given || [] : [given];
    if (values.length > cols.length) throw new Error(`more than ${cols.length} values for ${label}`);
    values.forEach((v, k) => {
      // The builder writes no cell for an empty setting, but writes every listed stage, an empty one included.
      if (v === null || v === undefined || (v === '' && key !== 'qualifiedStages')) return;
      const c = cols[k];
      const cell = typeof v === 'number' ? { type: 'n', value: v } : { type: 'inlineStr', value: String(v) };
      an.cells.set(KEY(r, c), { addr: `${colName(c)}${r}`, r, c, ...cell });
    });
  }
  return book;
}

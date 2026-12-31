'use strict';

const fs = require('fs');
const path = require('path');

const MP = require('../modules/mathprint-editor.js');

const repoRoot = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(repoRoot, 'sw.js'), 'utf8');

let passed = 0;
let failed = 0;

function test(id, name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    failed++;
    console.error(`[FAIL] #${id} ${name}: ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertEq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg ? msg + ' — ' : ''}expected "${expected}", got "${actual}"`);
  }
}

// 1-4: New templates POW10, EXPE, ABS & atomic ^( navigation
test(1, 'POW10 template inserts 10^() with cursor inside exponent', () => {
  const r = MP.insertTemplate('', 0, 'POW10');
  assertEq(r.expr, '10^()');
  assertEq(r.cursor, 4);
});

test(2, 'EXPE template inserts e^() with cursor inside exponent', () => {
  const r = MP.insertTemplate('', 0, 'EXPE');
  assertEq(r.expr, 'e^()');
  assertEq(r.cursor, 3);
});

test(3, 'ABS template inserts abs() with cursor inside bars', () => {
  const r = MP.insertTemplate('', 0, 'ABS');
  assertEq(r.expr, 'abs()');
  assertEq(r.cursor, 4);
});

test(4, 'LEFT/RIGHT step atomically across ^( exponent opener', () => {
  const expr = '2^(3)';
  assertEq(MP.moveCursor(expr, 3, 'LEFT').cursor, 1);
  assertEq(MP.moveCursor(expr, 1, 'RIGHT').cursor, 3);
});

// 5-6: Nested 4-way navigation & hasTallMathHtml
test(5, 'abs template is recognized by findTemplates and findEnclosingTemplates', () => {
  const enc = MP.findEnclosingTemplates('abs(-5)', 5);
  assert(enc.length === 1 && enc[0].tpl.kind === 'abs', 'expected enclosing abs template');
});

test(6, 'hasTallMathHtml recognizes mp-frac, mp-bigop, mp-mat, and mp-abs-wrap', () => {
  assert(MP.hasTallMathHtml('<span class="mp-frac">1/2</span>'));
  assert(MP.hasTallMathHtml('<span class="mp-bigop">∫</span>'));
  assert(MP.hasTallMathHtml('<span class="mp-mat">M</span>'));
  assert(MP.hasTallMathHtml('<span class="mp-abs-wrap">x</span>'));
  assert(!MP.hasTallMathHtml('<span>12+34</span>'));
});

// 7-11: diagnoseError for Syntax ERROR, Math ERROR (incl. logb), Cannot Solve
test(7, 'diagnoseError detects Syntax ERROR for 2**3, (1)/(), 1+2)', () => {
  assertEq(MP.diagnoseError('2**3', 'Syntax ERROR').type, 'syntax');
  assertEq(MP.diagnoseError('2**3', 'Syntax ERROR').errorPos, 2);
  assertEq(MP.diagnoseError('(1)/()', 'Syntax ERROR').errorPos, 5);
  assertEq(MP.diagnoseError('1+2)', 'Syntax ERROR').errorPos, 3);
});

test(8, 'diagnoseError detects Math ERROR for logb(1,8) pointing at base', () => {
  const d = MP.diagnoseError('logb(1,8)', 'Math ERROR');
  assertEq(d.type, 'math');
  assertEq(d.errorPos, 6);
});

test(9, 'diagnoseError detects Math ERROR for logb(2,-3) pointing at argument', () => {
  const d = MP.diagnoseError('logb(2,-3)', 'Math ERROR');
  assertEq(d.type, 'math');
  assertEq(d.errorPos, 9);
});

test(10, 'diagnoseError detects Math ERROR for 1/0 and sqrt(-4)', () => {
  assertEq(MP.diagnoseError('1/0', 'Math ERROR: Chia cho 0').errorPos, 3);
  assertEq(MP.diagnoseError('sqrt(-4)', 'Math ERROR', { isComplex: false }).type, 'math');
});

test(11, 'diagnoseError detects Cannot Solve explicitly', () => {
  const d = MP.diagnoseError('x^2+1=0', "Can't Solve");
  assertEq(d.type, 'cannot_solve');
  assertEq(d.titleEn, 'Cannot Solve');
  assertEq(d.titleVi, 'Cannot Solve');
});

// 12-17: index.html sync & LCD UI verification
test(12, 'index.html embeds synced mathprint-editor.js features', () => {
  const start = html.indexOf('<script data-module="mathprint-editor.js">');
  const end = html.indexOf('</script>', start);
  const embedded = html.slice(start, end);
  ['POW10', 'EXPE', 'ABS', "'^('", "'cannot_solve'", 'mp-abs-wrap'].forEach(tok => {
    assert(embedded.includes(tok), `embedded mathprint-editor.js missing ${tok}`);
  });
});

test(13, 'Status bar has S, A, M, STO, D/R/G, MathI/MathO, and 4-way scroll arrows', () => {
  ['ind-S', 'ind-A', 'ind-M', 'ind-STO', 'ind-ANG', 'ind-MATH', 'ind-SCROLL'].forEach(id => {
    assert(html.includes(`id="${id}"`), `missing status indicator #${id}`);
  });
  assert(html.includes("indSto.textContent = 'STO';"), 'ind-STO must show STO');
  assert(html.includes('<span>MathI/MathO</span>'), 'fx-580VN X ind-MATH missing MathI/MathO text');
  assert(html.includes("(canLeft ? '◀' : '') + (canUp ? '▲' : '') + (canDown ? '▼' : '') + (canRight ? '▶' : '')"), 'missing 4-way scroll arrows logic');
});

test(14, 'lcd-expr uses single-line horizontal scroll wired to syncLcdScrollIndicator', () => {
  assert(html.includes('overflow-x: auto; overflow-y: hidden; white-space: nowrap;'), 'lcd-expr missing horizontal scroll styles');
  assert(html.includes("getElementById('lcd-expr')?.addEventListener('scroll', syncLcdScrollIndicator"), 'missing lcd-expr scroll listener');
  assert(html.includes("getElementById('lcd-result')?.addEventListener('scroll', syncLcdScrollIndicator"), 'missing lcd-result scroll listener');
});

test(15, 'MathPrint 2D supports mp-abs-wrap, mp-paren-wrap, and dashed empty boxes', () => {
  assert(html.includes('.mp-abs-wrap'), 'missing .mp-abs-wrap CSS');
  assert(html.includes("fn === 'abs'"), 'renderMathNode missing abs handler');
  assert(html.includes('border: max(1px, calc(0.65 * var(--px))) dashed var(--lcd-3);'), 'empty mp-box should use dashed border');
});

test(16, 'Error screen shows Casio titles, [AC] : Cancel, [◀][▶] : Goto buttons', () => {
  assert(html.includes("const cancelLine = '[AC]  : Cancel';"), 'missing [AC] : Cancel line');
  assert(html.includes("const gotoLine = '[◀][▶] : Goto';"), 'missing [◀][▶] : Goto line');
  assert(html.includes('data-key="AC"'), 'missing clickable AC Cancel button');
  assert(html.includes('data-key="RIGHT"'), 'missing clickable Goto button');
  assert(html.includes("type: 'cannot_solve'"), 'executeSolveNow missing cannot_solve type');
});

test(17, 'sw.js defines valid casio-classwiz cache version', () => {
  assert(/const CACHE_NAME = 'casio-classwiz-v\d+\.\d+\.\d+';/.test(sw), 'sw.js cache name missing or invalid');
});

console.log(`Step 3 LCD & MathPrint Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

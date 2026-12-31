'use strict';

const fs = require('fs');
const path = require('path');

const E = require('../modules/exact-engine.js');
globalThis.CasioExactEngine = E;
const P = require('../modules/parser.js');
const F = require('../modules/formatter.js');
const CF = require('../modules/calc-features.js');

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

// 1-4: Exact S⇔D cycles
test(1, 'S⇔D cycles for 1/2 -> exact 1/2 & Dec 0.5', () => {
  const v = P.evalASTExact(P.parseToAST('1/2'), { angleUnit: 'DEG', varsMap: {} });
  const cy = F.buildExactCycles(v, 'NORM', 'math_math');
  assertEq(cy[0].text, '1/2');
  assertEq(cy[1].label, 'Dec');
  assertEq(cy[1].text, '0.5');
});

test(2, 'S⇔D cycles for sqrt(8) -> 2√2 & Dec 2.828427125', () => {
  const v = P.evalASTExact(P.parseToAST('sqrt(8)'), { angleUnit: 'DEG', varsMap: {} });
  const cy = F.buildExactCycles(v, 'NORM', 'math_math');
  assertEq(cy[0].text, '2√2');
  assertEq(cy[1].text, '2.828427125');
});

test(3, 'S⇔D cycles for 1/2 + sqrt(3) -> (1+2√3)/2 & Dec 2.232050808', () => {
  const v = P.evalASTExact(P.parseToAST('(1)/(2)+sqrt(3)'), { angleUnit: 'DEG', varsMap: {} });
  const cy = F.buildExactCycles(v, 'NORM', 'math_math');
  assertEq(cy[0].text, '(1+2√3)/2');
  assertEq(cy[1].text, '2.232050808');
});

test(4, 'S⇔D cycles for 7/3 include mixed 2 1/3 and recurring 2.(3)', () => {
  const v = P.evalASTExact(P.parseToAST('7/3'), { angleUnit: 'DEG', varsMap: {} });
  const cy = F.buildExactCycles(v, 'NORM', 'math_math');
  assert(cy.some(c => c.label === 'a b/c' && c.text === '2 1/3'), 'missing mixed 2 1/3');
  assert(cy.some(c => c.label === '0.(a)' && c.text === '2.(3)'), 'missing recurring 2.(3)');
});

// 5-9: FACT, GCD, LCM, ÷R, combinatorics
test(5, 'FACT factorPrime(360) = 2³×3²×5, 120 = 2³×3×5, 97 prime', () => {
  assertEq(CF.factorPrime(360).text, '2³×3²×5');
  assertEq(CF.factorPrime(120).text, '2³×3×5');
  assert(CF.factorPrime(97).isPrime === true && CF.factorPrime(97).text === '97');
});

test(6, 'GCD(48, 18) = 6 and LCM(12, 18) = 36', () => {
  assertEq(CF.computeGcd(48, 18), 6);
  assertEq(CF.computeLcm(12, 18), 36);
});

test(7, '17 ÷R 5 returns quotient 3, remainder 2', () => {
  const dr = CF.computeDivRem(17, 5);
  assertEq(dr.quotient, 3);
  assertEq(dr.remainder, 2);
  assertEq(dr.text, '3, R=2');
});

test(8, '12C3 = 220, 12P3 = 1320, 5! = 120, 20! BigInt exact', () => {
  assertEq(E.nCrBig(12, 3).toString(), '220');
  assertEq(E.nPrBig(12, 3).toString(), '1320');
  assertEq(E.factorialBig(5).toString(), '120');
  assertEq(E.factorialBig(20).toString(), '2432902008176640000');
});

test(9, 'CALC extractCalcVars & SOLVE Newton 2*x+5=13 -> x=4, L-R=0', () => {
  assertEq(CF.extractCalcVars('2*x+3*y').join(','), 'x,y');
  const sol = CF.solveNewton('2*x+5=13', (ex, xv) => Function('x', `return (${ex});`)(xv), 0, 'x');
  assert(sol.ok && sol.root === 4 && sol.residual === 0, 'expected x=4, L-R=0');
});

// 10-16: index.html Calculate keys wiring & PC keyboard shortcuts
test(10, 'Authentic fx-580VN X ALPHA aMap matches printed pink labels', () => {
  [
    "TOOLS:'='", "LPAREN:'x'", "RPAREN:'y'", "FORMAT:'z'", "MPLUS:'M'",
    "FRAC:'÷R'", "MUL:'GCD('", "DIV:'LCM('", "ADD:'intp('", "SUB:'intg('",
    "DOT:'ranint('", "ANS:'PreAns'"
  ].forEach(tok => assert(html.includes(tok), `aMap missing ${tok}`));
});

test(11, 'STO varKeyMap and RECALL shortcuts map LPAREN->x, RPAREN->y, FORMAT->z', () => {
  assert(html.includes("LPAREN:'x', RPAREN:'y', FORMAT:'z', VAR:'x', FRAC:'z', MPLUS:'M'"), 'varKeyMap mismatch');
  assert(html.includes("LPAREN:'x', VAR:'x', RPAREN:'y', FORMAT:'z'"), 'recall_table shortcut mismatch');
});

test(12, 'ALPHA+DEL and Ctrl+Z trigger performUndo()', () => {
  assert(html.includes('undoStack: []'), 'missing state.undoStack');
  assert(html.includes('function pushUndo()'), 'missing pushUndo');
  assert(html.includes('function performUndo()'), 'missing performUndo');
  assert(html.includes('if (state.alpha) { performUndo(); return; }'), 'ALPHA+DEL missing performUndo');
  assert(html.includes("e.key.toLowerCase() === 'z'"), 'missing Ctrl+Z undo shortcut');
});

test(13, 'Standalone variable C tokenized as id (not unconditionally op)', () => {
  assert(!html.includes("if (id === 'P' || id === 'C') tokens.push({ t: 'op', v: id });"), 'old unconditional P/C op override still present');
});

test(14, 'insertStr auto-continues Ans on ÷, ÷R, P, C and autoCloseTrailingParens wired', () => {
  assert(html.includes("/^(?:[+\\-*/^!%÷]|P$|C$)/.test(str)"), 'insertStr missing Ans continuation for ÷/÷R/P/C');
  assert(html.includes('function autoCloseTrailingParens(raw)'), 'missing autoCloseTrailingParens');
  assert(html.includes('const evalExprStr = autoCloseTrailingParens(exprStr);'), 'evalAndStoreResult missing autoCloseTrailingParens call');
});

test(15, 'Full PC keyboard shortcut mapping present with Ctrl/Meta/Alt guard', () => {
  [
    "if (e.ctrlKey || e.metaKey || e.altKey) return;",
    "e.key === 'F1'", "e.key === 'F2'", "e.key === 'Escape'",
    "e.key === ','", "e.key === '!'", "e.key === '%'",
    "m:'HOME'", "d:'FORMAT'", "c:'TOOLS'", "o:'CATALOG'",
    "s:'SIN'", "k:'COS'", "t:'TAN'", "l:'LOGB'", "n:'LN'",
    "r:'SQRT'", "q:'SQ'", "f:'FRAC'", "e:'EXP'", "x:'VAR'", "a:'ANS'", "g:'STO'"
  ].forEach(tok => assert(html.includes(tok), `keydown listener missing ${tok}`));
});

test(16, 'sw.js defines valid casio-classwiz cache version', () => {
  assert(/const CACHE_NAME = 'casio-classwiz-v\d+\.\d+\.\d+';/.test(sw), 'sw.js cache name missing or invalid');
});

console.log(`Step 4 Calculate Keys Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

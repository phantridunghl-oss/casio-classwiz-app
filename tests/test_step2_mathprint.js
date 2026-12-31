'use strict';

const E = require('../modules/exact-engine.js');
globalThis.CasioExactEngine = E;
const P = require('../modules/parser.js');
const F = require('../modules/formatter.js');
const MP = require('../modules/mathprint-editor.js');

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

// 1-8: Template insertions
test(1, 'FRAC empty inserts ()/() with cursor inside numerator', () => {
  const r = MP.insertTemplate('', 0, 'FRAC');
  assertEq(r.expr, '()/()');
  assertEq(r.cursor, 1);
});

test(2, 'FRAC wraps preceding integer into numerator', () => {
  const r = MP.insertTemplate('12', 2, 'FRAC');
  assertEq(r.expr, '(12)/()');
  assertEq(r.cursor, 6);
});

test(3, 'FRAC wraps preceding parenthesized group into numerator', () => {
  const r = MP.insertTemplate('(1+2)', 5, 'FRAC');
  assertEq(r.expr, '((1+2))/()');
  assertEq(r.cursor, 9);
});

test(4, 'MIXED_FRAC after integer inserts W+()/() with cursor in numerator', () => {
  const r = MP.insertTemplate('2', 1, 'MIXED_FRAC');
  assertEq(r.expr, '2+()/()');
  assertEq(r.cursor, 3);
});

test(5, 'SQRT and CBRT templates place cursor inside body', () => {
  const s = MP.insertTemplate('', 0, 'SQRT');
  assertEq(s.expr, 'sqrt()');
  assertEq(s.cursor, 5);
  const c = MP.insertTemplate('', 0, 'CBRT');
  assertEq(c.expr, 'cbrt()');
  assertEq(c.cursor, 5);
});

test(6, 'NROOT and LOGB templates place cursor in first slot', () => {
  const n = MP.insertTemplate('', 0, 'NROOT');
  assertEq(n.expr, 'nroot(,)');
  assertEq(n.cursor, 6);
  const l = MP.insertTemplate('', 0, 'LOGB');
  assertEq(l.expr, 'logb(,)');
  assertEq(l.cursor, 5);
});

test(7, 'POW template places cursor inside exponent', () => {
  const p = MP.insertTemplate('2', 1, 'POW');
  assertEq(p.expr, '2^()');
  assertEq(p.cursor, 3);
});

test(8, 'INT, DDX, SUM, PROD templates place cursor in body slot', () => {
  assertEq(MP.insertTemplate('', 0, 'INT').expr, 'int(,,)');
  assertEq(MP.insertTemplate('', 0, 'INT').cursor, 4);
  assertEq(MP.insertTemplate('', 0, 'DDX').expr, 'ddx(,)');
  assertEq(MP.insertTemplate('', 0, 'DDX').cursor, 4);
  assertEq(MP.insertTemplate('', 0, 'SUM').expr, 'sum(,,)');
  assertEq(MP.insertTemplate('', 0, 'SUM').cursor, 4);
  assertEq(MP.insertTemplate('', 0, 'PROD').expr, 'prod(,,)');
  assertEq(MP.insertTemplate('', 0, 'PROD').cursor, 5);
});

// 9-15: 4-way cursor navigation
test(9, 'LEFT/RIGHT jump across fraction divider )/( in single press', () => {
  const expr = '(1)/(2)';
  const r = MP.moveCursor(expr, 2, 'RIGHT'); // right after '1', before ')/('
  assertEq(r.cursor, 5); // start of den '2'
  const l = MP.moveCursor(expr, 5, 'LEFT');
  assertEq(l.cursor, 2); // end of num '1'
});

test(10, 'DOWN/UP move between numerator and denominator of fraction', () => {
  const expr = '(12)/(34)';
  const dn = MP.moveCursor(expr, 2, 'DOWN'); // offset 1 in num
  assert(dn.handled, 'DOWN should be handled in num');
  assertEq(dn.cursor, 7); // offset 1 in den
  const up = MP.moveCursor(expr, 8, 'UP'); // offset 2 in den
  assert(up.handled, 'UP should be handled in den');
  assertEq(up.cursor, 3); // offset 2 in num
});

test(11, 'UP/DOWN navigate INT limits (body -> lo -> hi -> lo)', () => {
  const expr = 'int(x,0,1)';
  const dn = MP.moveCursor(expr, 4, 'DOWN'); // body -> lo
  assert(dn.handled && dn.cursor === 6, `Expected lo (6), got ${dn.cursor}`);
  const up = MP.moveCursor(expr, 6, 'UP'); // lo -> hi
  assert(up.handled && up.cursor === 8, `Expected hi (8), got ${up.cursor}`);
  const dn2 = MP.moveCursor(expr, 8, 'DOWN'); // hi -> lo
  assert(dn2.handled && dn2.cursor === 6, `Expected lo (6), got ${dn2.cursor}`);
});

test(12, 'UP/DOWN navigate LOGB base <-> arg', () => {
  const expr = 'logb(2,8)';
  const up = MP.moveCursor(expr, 5, 'UP'); // base -> arg
  assert(up.handled && up.cursor === 7, `Expected arg (7), got ${up.cursor}`);
  const dn = MP.moveCursor(expr, 7, 'DOWN'); // arg -> base
  assert(dn.handled && dn.cursor === 5, `Expected base (5), got ${dn.cursor}`);
});

test(13, 'DOWN from POW exponent exits right after closing paren', () => {
  const expr = '2^(3)+1';
  const dn = MP.moveCursor(expr, 4, 'DOWN');
  assert(dn.handled && dn.cursor === 5, `Expected exit (5), got ${dn.cursor}`);
});

test(14, 'LEFT/RIGHT step atomically over multi-char tokens (sin(, Ans, ÷R)', () => {
  assertEq(MP.moveCursor('Ans+1', 0, 'RIGHT').cursor, 3);
  assertEq(MP.moveCursor('Ans+1', 3, 'LEFT').cursor, 0);
  assertEq(MP.moveCursor('sin(30)', 0, 'RIGHT').cursor, 4);
  assertEq(MP.moveCursor('sin(30)', 4, 'LEFT').cursor, 0);
  assertEq(MP.moveCursor('17÷R5', 2, 'RIGHT').cursor, 4);
  assertEq(MP.moveCursor('17÷R5', 4, 'LEFT').cursor, 2);
});

test(15, 'UP/DOWN at top-level returns handled:false for LCD history scroll', () => {
  assertEq(MP.moveCursor('12+34', 5, 'UP').handled, false);
  assertEq(MP.moveCursor('12+34', 5, 'DOWN').handled, false);
});

// 16-19: Smart DEL inside templates
test(16, 'DEL empty sqrt() removes whole template', () => {
  const r = MP.deleteAtCursor('1+sqrt()+2', 7);
  assertEq(r.expr, '1++2');
  assertEq(r.cursor, 2);
});

test(17, 'DEL empty frac ()/() removes whole template', () => {
  const r = MP.deleteAtCursor('()/()', 4);
  assertEq(r.expr, '');
  assertEq(r.cursor, 0);
});

test(18, 'DEL non-empty sqrt(9) right after opening unwraps to 9', () => {
  const r = MP.deleteAtCursor('sqrt(9)', 5);
  assertEq(r.expr, '9');
  assertEq(r.cursor, 0);
});

test(19, 'DEL right after comma in logb(2,) moves cursor left without breaking template', () => {
  const r = MP.deleteAtCursor('logb(2,)', 7);
  assertEq(r.expr, 'logb(2,)');
  assertEq(r.cursor, 6);
});

// 20: Auto-sizing parentheses helper
test(20, 'hasTallMathHtml detects fractions, bigops, and matrices', () => {
  assert(MP.hasTallMathHtml('<span class="mp-frac">x</span>'));
  assert(MP.hasTallMathHtml('<span class="mp-bigop">∫</span>'));
  assert(MP.hasTallMathHtml('<span class="mp-mat">M</span>'));
  assert(!MP.hasTallMathHtml('<span>2+3</span>'));
});

// 21-26: Exact MathPrint calculations + S⇔D cycles
test(21, '1/2 + sqrt(3) displays as exact combined (1+2√3)/2 and toggles S⇔D', () => {
  const ast = P.parseToAST('(1)/(2)+sqrt(3)');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', varsMap: {} });
  assertEq(v.toDisplay().text, '(1+2√3)/2');
  assert(v.toDisplay().html.includes('mp-frac') && v.toDisplay().html.includes('mp-rad-svg'));
  const cycles = F.buildExactCycles(v, 'NORM', 'math_math');
  assertEq(cycles[0].text, '(1+2√3)/2');
  assertEq(cycles[1].label, 'Dec');
  assertEq(cycles[1].text, '2.232050808');
});

test(22, '1/2 + 2^3 + logb(2,8) = 23/2 exact', () => {
  const ast = P.parseToAST('(1)/(2)+2^(3)+logb(2,8)');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', varsMap: {} });
  assertEq(v.toDisplay().text, '23/2');
});

test(23, 'cbrt(8) = 2, cbrt(-27) = -3, cbrt(8/27) = 2/3, nroot(4,16) = 2', () => {
  assertEq(P.evalASTExact(P.parseToAST('cbrt(8)'), {}).toDisplay().text, '2');
  assertEq(P.evalASTExact(P.parseToAST('cbrt(-27)'), {}).toDisplay().text, '−3');
  assertEq(P.evalASTExact(P.parseToAST('cbrt(8/27)'), {}).toDisplay().text, '2/3');
  assertEq(P.evalASTExact(P.parseToAST('nroot(4,16)'), {}).toDisplay().text, '2');
});

test(24, 'int(x^(2),0,1) = 1/3 exact', () => {
  const ast = P.parseToAST('int(x^(2),0,1)');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', varsMap: {} });
  assertEq(v.toDisplay().text, '1/3');
});

test(25, 'ddx(x^(3),2) = 12 exact', () => {
  const ast = P.parseToAST('ddx(x^(3),2)');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', varsMap: {} });
  assertEq(v.toDisplay().text, '12');
});

test(26, 'sum(x,1,5) = 15 and prod(x,1,4) = 24 exact', () => {
  assertEq(P.evalASTExact(P.parseToAST('sum(x,1,5)'), {}).toDisplay().text, '15');
  assertEq(P.evalASTExact(P.parseToAST('prod(x,1,4)'), {}).toDisplay().text, '24');
});

// 27-32: Error diagnosis & Goto cursor positioning
test(27, 'Diagnose 2**3 as Syntax ERROR with Goto at index 2 (between × and ×)', () => {
  const d = MP.diagnoseError('2**3', 'Syntax ERROR');
  assertEq(d.type, 'syntax');
  assertEq(d.errorPos, 2);
});

test(28, 'Diagnose 1/0 as Math ERROR with Goto at index 3 (right after 0)', () => {
  const d = MP.diagnoseError('1/0', 'Math ERROR: Chia cho 0');
  assertEq(d.type, 'math');
  assertEq(d.errorPos, 3);
});

test(29, 'Diagnose (1)/(0) as Math ERROR with Goto at index 6 (after 0 in den)', () => {
  const d = MP.diagnoseError('(1)/(0)', 'Math ERROR: Chia cho 0');
  assertEq(d.type, 'math');
  assertEq(d.errorPos, 6);
});

test(30, 'Diagnose empty template slot (1)/() as Syntax ERROR inside den (index 5)', () => {
  const d = MP.diagnoseError('(1)/()', 'Syntax ERROR');
  assertEq(d.type, 'syntax');
  assertEq(d.errorPos, 5);
});

test(31, 'Diagnose sqrt(-4) as Math ERROR in real mode', () => {
  const d = MP.diagnoseError('sqrt(-4)', 'Math ERROR', { isComplex: false });
  assertEq(d.type, 'math');
  assertEq(d.errorPos, 7);
});

test(32, '1++2 is valid unary plus and evaluates to 3', () => {
  const ast = P.parseToAST('1++2');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', varsMap: {} });
  assertEq(v.toDisplay().text, '3');
});

console.log(`Step 2 MathPrint Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

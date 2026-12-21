'use strict';

const M = require('../modules/input-manager.js');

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

test(1, 'Primary digits and operators', () => {
  assertEq(M.resolveKeyText('7').text, '7');
  assertEq(M.resolveKeyText('ADD').text, '+');
  assertEq(M.resolveKeyText('MUL').text, '*');
  assertEq(M.resolveKeyText('DIV').text, '/');
});

test(2, 'ALPHA + CALC (TOOLS) produces "="', () => {
  const res = M.resolveKeyText('TOOLS', { alpha: true });
  assertEq(res.text, '=');
  assert(res.valid, 'Expected valid "="');
});

test(3, 'NEG key produces minus sign "-"', () => {
  const res = M.resolveKeyText('NEG');
  assertEq(res.text, '-');
  assert(res.valid, 'Expected valid "-"');
});

test(4, 'SHIFT math functions', () => {
  assertEq(M.resolveKeyText('SQRT', { shift: true }).text, 'cbrt(');
  assertEq(M.resolveKeyText('SIN', { shift: true }).text, 'asin(');
  assertEq(M.resolveKeyText('INV', { shift: true }).text, '!');
  assertEq(M.resolveKeyText('RPAREN', { shift: true }).text, ',');
});

test(5, 'ALPHA variable letters A-F, x, y, M', () => {
  assertEq(M.resolveKeyText('NEG', { alpha: true }).text, 'A');
  assertEq(M.resolveKeyText('DMS', { alpha: true }).text, 'B');
  assertEq(M.resolveKeyText('INV', { alpha: true }).text, 'C');
  assertEq(M.resolveKeyText('SIN', { alpha: true }).text, 'D');
  assertEq(M.resolveKeyText('COS', { alpha: true }).text, 'E');
  assertEq(M.resolveKeyText('TAN', { alpha: true }).text, 'F');
  assertEq(M.resolveKeyText('RPAREN', { alpha: true }).text, 'x');
  assertEq(M.resolveKeyText('FORMAT', { alpha: true }).text, 'y');
  assertEq(M.resolveKeyText('MPLUS', { alpha: true }).text, 'M');
});

test(6, 'ALPHA spreadsheet aggregate functions', () => {
  assertEq(M.resolveKeyText('ADD', { alpha: true }).text, 'SUM(');
  assertEq(M.resolveKeyText('SUB', { alpha: true }).text, 'AVG(');
  assertEq(M.resolveKeyText('LPAREN', { alpha: true }).text, 'MIN(');
  assertEq(M.resolveKeyText('ANS', { alpha: true }).text, 'MAX(');
});

test(7, 'applyInsert at beginning, middle, and end', () => {
  const a = M.applyInsert('1234', 0, '-');
  assertEq(a.value, '-1234'); assertEq(a.caret, 1);
  const b = M.applyInsert('-123.456', 5, '99');
  assertEq(b.value, '-123.99456'); assertEq(b.caret, 7);
  const c = M.applyInsert('H2O', 3, '4');
  assertEq(c.value, 'H2O4'); assertEq(c.caret, 4);
});

test(8, 'applyDelete removes single char before caret and clamps at 0', () => {
  const a = M.applyDelete('-123.99456', 7);
  assertEq(a.value, '-123.9456'); assertEq(a.caret, 6);
  const b = M.applyDelete('12', 0);
  assertEq(b.value, '12'); assertEq(b.caret, 0);
});

test(9, 'Base-N BIN rejects 2..9', () => {
  assert(M.resolveKeyText('0', { baseFrom: 2 }).valid);
  assert(M.resolveKeyText('1', { baseFrom: 2 }).valid);
  assert(!M.resolveKeyText('2', { baseFrom: 2 }).valid);
  assert(!M.resolveKeyText('9', { baseFrom: 2 }).valid);
});

test(10, 'Base-N OCT allows 0..7 and rejects 8..9', () => {
  assert(M.resolveKeyText('7', { baseFrom: 8 }).valid);
  assert(!M.resolveKeyText('8', { baseFrom: 8 }).valid);
});

test(11, 'Base-N HEX accepts A..F and rejects invalid', () => {
  assertEq(M.resolveKeyText('NEG', { baseFrom: 16 }).text, 'A');
  assertEq(M.resolveKeyText('TAN', { baseFrom: 16 }).text, 'F');
  assert(M.resolveKeyText('9', { baseFrom: 16 }).valid);
  assert(!M.resolveKeyText('SIN', { baseFrom: 2 }).valid);
});

test(12, 'Base-N allows negative sign across bases', () => {
  assertEq(M.resolveKeyText('NEG', { baseFrom: 10 }).text, '-');
  assertEq(M.resolveKeyText('SUB', { baseFrom: 2 }).text, '-');
});

test(13, 'computeGridMove 2D navigation', () => {
  assertEq(M.computeGridMove(0, 6, 3, 'RIGHT' === 'NEXT' ? 'NEXT' : 'NEXT'), 1);
  assertEq(M.computeGridMove(0, 6, 3, 'PREV'), 5);
  assertEq(M.computeGridMove(0, 6, 3, 'DOWN'), 3);
  assertEq(M.computeGridMove(3, 6, 3, 'DOWN'), 0);
  assertEq(M.computeGridMove(1, 6, 3, 'UP'), 4);
  assertEq(M.computeGridMove(4, 6, 3, 'UP'), 1);
});

test(14, 'createTracker returns expected state fields', () => {
  const t = M.createTracker();
  assertEq(t.activeIdx, 0);
  assertEq(t.caret, 0);
  assertEq(t.fresh, true);
  assertEq(t.extCaret, 0);
});

test(15, 'Unknown key returns invalid null text safely', () => {
  const r = M.resolveKeyText('NON_EXISTENT_KEY');
  assertEq(r.text, null);
  assertEq(r.valid, false);
});

console.log(`Keypad Input Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

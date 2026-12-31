'use strict';

const E = require('../modules/exact-engine.js');
globalThis.CasioExactEngine = E;
const S = require('../modules/solvers.js');
globalThis.CasioSolvers = S;
const UI = require('../modules/eq-ineq-ui.js');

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

// 1-4: Grid Enter advancement
test(1, 'advanceGridOnEnter moves to next cell even when unchanged (isEditing=false)', () => {
  const r = UI.advanceGridOnEnter(0, 3, false);
  assertEq(r.action, 'next');
  assertEq(r.nextIdx, 1);
});

test(2, 'advanceGridOnEnter moves to next cell while editing non-last cell', () => {
  const r = UI.advanceGridOnEnter(1, 3, true);
  assertEq(r.action, 'next');
  assertEq(r.nextIdx, 2);
});

test(3, 'advanceGridOnEnter confirms last cell when editing', () => {
  const r = UI.advanceGridOnEnter(2, 3, true);
  assertEq(r.action, 'confirm');
  assertEq(r.nextIdx, 2);
});

test(4, 'advanceGridOnEnter solves on last cell when not editing', () => {
  const r = UI.advanceGridOnEnter(2, 3, false);
  assertEq(r.action, 'solve');
  assertEq(r.nextIdx, 2);
});

// 5-13: Polynomial equation results (deg 0..4)
test(5, 'Degree 1: 2x - 5 = 0 -> x = 5/2 (not [object Object])', () => {
  const pages = UI.buildPolyResultPages([2, -5], 'vi');
  assertEq(pages.length, 1);
  assertEq(pages[0].label, 'x=');
  assertEq(pages[0].text, '5/2');
  assertEq(pages[0].decText, '2.5');
  assert(pages[0].html && pages[0].html.includes('mp-frac'));
});

test(6, 'Degree 2 rational: x² - 3x + 2 = 0 -> x₁=2, x₂=1, GTNN (3/2, -1/4)', () => {
  const pages = UI.buildPolyResultPages([1, -3, 2], 'vi');
  assertEq(pages[0].text, '2');
  assertEq(pages[1].text, '1');
  assert(pages[2].top.includes('GTNN'));
  assertEq(pages[2].label, 'x=');
  assertEq(pages[2].text, '3/2');
  assertEq(pages[3].label, 'y=');
  assertEq(pages[3].text, '−1/4');
});

test(7, 'Degree 2 irrational: x² - 3x + 1 = 0 -> (3+√5)/2, (3−√5)/2', () => {
  const pages = UI.buildPolyResultPages([1, -3, 1], 'vi');
  assertEq(pages[0].text, '(3+√5)/2');
  assertEq(pages[0].decText, '2.618033989');
  assert(pages[0].html.includes('mp-frac') && pages[0].html.includes('mp-rad-svg'));
  assertEq(pages[1].text, '(3−√5)/2');
  assertEq(pages[1].decText, '0.3819660113');
  assertEq(pages[2].text, '3/2');
  assertEq(pages[3].text, '−5/4');
});

test(8, 'Degree 2 double root: x² - 4x + 4 = 0 -> x=2, GTNN (2, 0)', () => {
  const pages = UI.buildPolyResultPages([1, -4, 4], 'vi');
  assertEq(pages[0].label, 'x=');
  assertEq(pages[0].text, '2');
  assertEq(pages[1].text, '2');
  assertEq(pages[2].text, '0');
});

test(9, 'Degree 2 complex: x² + 2x + 5 = 0 -> −1+2i, −1−2i', () => {
  const pages = UI.buildPolyResultPages([1, 2, 5], 'vi');
  assertEq(pages[0].text, '−1+2i');
  assertEq(pages[1].text, '−1−2i');
});

test(10, 'Degree 2 pure imaginary radical: x² + 2 = 0 -> √2i, −√2i', () => {
  const pages = UI.buildPolyResultPages([1, 0, 2], 'vi');
  assertEq(pages[0].text, '√2i');
  assert(pages[0].html.includes('mp-rad-svg'));
  assertEq(pages[1].text, '−√2i');
});

test(11, 'Degree 2 negative leading: -x² + 4 = 0 -> x₁=2, x₂=−2, GTLN (0, 4)', () => {
  const pages = UI.buildPolyResultPages([-1, 0, 4], 'vi');
  assertEq(pages[0].text, '2');
  assertEq(pages[1].text, '−2');
  assert(pages[2].top.includes('GTLN'));
  assertEq(pages[2].text, '0');
  assertEq(pages[3].text, '4');
});

test(12, 'Degree 3: x³ - 6x² + 11x - 6 = 0 -> 3, 2, 1 + Local Max/Min', () => {
  const pages = UI.buildPolyResultPages([1, -6, 11, -6], 'vi', undefined, true);
  assertEq(pages[0].text, '3');
  assertEq(pages[1].text, '2');
  assertEq(pages[2].text, '1');
  assert(pages.length === 7, `Expected 7 pages (3 roots + Max x,y + Min x,y), got ${pages.length}`);
  assert(pages[3].top.includes('Cực đại'));
  assert(pages[5].top.includes('Cực tiểu'));
});

test(13, 'Degree 4: x⁴ - 5x² + 4 = 0 -> 2, 1, −1, −2', () => {
  const pages = UI.buildPolyResultPages([1, 0, -5, 0, 4], 'vi');
  const vals = pages.map(p => p.text).join(',');
  assertEq(vals, '2,1,−1,−2');
});

// 14-19: Simultaneous linear systems (2x2..4x4 + singular)
test(14, 'System 2x2 integer: 2x+y=5, x-y=1 -> x=2, y=1', () => {
  const pages = UI.buildSimResultPages([2, 1, 5, 1, -1, 1], 2, 'vi');
  assertEq(pages[0].label, 'x=');
  assertEq(pages[0].text, '2');
  assertEq(pages[1].label, 'y=');
  assertEq(pages[1].text, '1');
});

test(15, 'System 2x2 exact fraction: 2x+y=2, x-y=0 -> x=2/3, y=2/3', () => {
  const pages = UI.buildSimResultPages([2, 1, 2, 1, -1, 0], 2, 'vi');
  assertEq(pages[0].text, '2/3');
  assert(pages[0].html && pages[0].html.includes('mp-frac'));
  assertEq(pages[0].decText, '0.6666666667');
  assertEq(pages[1].text, '2/3');
});

test(16, 'System 3x3 unique: x+y+z=6, 2x-y+z=3, x+2y-z=2 -> 1, 2, 3', () => {
  const pages = UI.buildSimResultPages([1, 1, 1, 6, 2, -1, 1, 3, 1, 2, -1, 2], 3, 'vi');
  assertEq(pages.map(p => p.text).join(','), '1,2,3');
});

test(17, 'System 4x4 unique: diagonal -> 1, 2, 3, 4', () => {
  const c = [
    1,0,0,0,1,
    0,1,0,0,2,
    0,0,1,0,3,
    0,0,0,1,4
  ];
  const pages = UI.buildSimResultPages(c, 4, 'vi');
  assertEq(pages.map(p => p.label + p.text).join(','), 'x=1,y=2,z=3,t=4');
});

test(18, 'System no solution -> Vô nghiệm', () => {
  const pages = UI.buildSimResultPages([1, 1, 2, 2, 2, 5], 2, 'vi');
  assertEq(pages[0].msg, 'Vô nghiệm');
});

test(19, 'System infinite solutions -> Vô số nghiệm', () => {
  const pages = UI.buildSimResultPages([1, 1, 2, 2, 2, 4], 2, 'vi');
  assertEq(pages[0].msg, 'Vô số nghiệm');
});

// 20-26: Polynomial inequalities (deg 2..4 + special cases)
test(20, 'Inequality x² - 2 < 0 -> exact −√2 < x < √2 and decimal S⇔D', () => {
  const r = UI.buildInequalityResult([1, 0, -2], '<', 'vi');
  assertEq(r.text, '−√2 < x < √2');
  assert(r.html && r.html.includes('mp-rad-svg'));
  assertEq(r.decText, '−1.414213562 < x < 1.414213562');
});

test(21, 'Inequality x² - 5x + 6 > 0 -> x < 2, 3 < x', () => {
  const r = UI.buildInequalityResult([1, -5, 6], '>', 'vi');
  assertEq(r.text, 'x < 2, 3 < x');
});

test(22, 'Inequality x² - 4x + 4 ≤ 0 -> x = 2', () => {
  const r = UI.buildInequalityResult([1, -4, 4], '≤', 'vi');
  assertEq(r.text, 'x = 2');
});

test(23, 'Inequality x² - 4x + 4 > 0 -> x ≠ 2', () => {
  const r = UI.buildInequalityResult([1, -4, 4], '>', 'vi');
  assertEq(r.text, 'x ≠ 2');
});

test(24, 'Inequality x² + 1 > 0 -> Mọi số thực / All Real Numbers', () => {
  assertEq(UI.buildInequalityResult([1, 0, 1], '>', 'vi').text, 'Mọi số thực');
  assertEq(UI.buildInequalityResult([1, 0, 1], '>', 'en').text, 'All Real Numbers');
});

test(25, 'Inequality x² + 1 < 0 -> Vô nghiệm / No Solution', () => {
  assertEq(UI.buildInequalityResult([1, 0, 1], '<', 'vi').text, 'Vô nghiệm');
  assertEq(UI.buildInequalityResult([1, 0, 1], '<', 'en').text, 'No Solution');
});

test(26, 'Higher-degree inequalities: x³ - x > 0 and x⁴ - 5x² + 4 ≤ 0', () => {
  const r3 = UI.buildInequalityResult([1, 0, -1, 0], '>', 'vi');
  assert(r3.text.includes('−1') && r3.text.includes('0') && r3.text.includes('1'), `Unexpected deg3: ${r3.text}`);
  const r4 = UI.buildInequalityResult([1, 0, -5, 0, 4], '≤', 'vi');
  assert(r4.text.includes('−2') && r4.text.includes('−1') && r4.text.includes('1') && r4.text.includes('2'), `Unexpected deg4: ${r4.text}`);
});

console.log(`Step 4 MENU/Eq/Ineq Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

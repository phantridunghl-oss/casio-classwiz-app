'use strict';

const fs = require('fs');
const path = require('path');

const E = require('../modules/exact-engine.js');
globalThis.CasioExactEngine = E;
const P = require('../modules/parser.js');
const S = require('../modules/solvers.js');
const F = require('../modules/formatter.js');
const X = require('../modules/extended-tools.js');

const results = [];
let passed = 0;
let failed = 0;

function test(id, category, name, fn) {
  try {
    fn();
    results.push({ id, category, name, status: 'PASS' });
    passed++;
  } catch (err) {
    results.push({ id, category, name, status: 'FAIL', error: err.message });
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

function assertNear(actual, expected, tol = 1e-5, msg = '') {
  if (typeof actual !== 'number' || !Number.isFinite(actual) || Math.abs(actual - expected) > tol) {
    throw new Error(`${msg ? msg + ' — ' : ''}expected ~${expected} (±${tol}), got ${actual}`);
  }
}

// 1-8: ExactFrac & ExactVal arithmetic
test(1, 'Exact Engine', '1/3 + 1/6 = 1/2', () => {
  const a = new E.ExactFrac(1n, 3n).add(new E.ExactFrac(1n, 6n));
  assertEq(a.toText(), '1/2');
});
test(2, 'Exact Engine', '2/3 + 1/3 = 1', () => {
  const a = new E.ExactFrac(2n, 3n).add(new E.ExactFrac(1n, 3n));
  assertEq(a.toText(), '1');
});
test(3, 'Exact Engine', '√12 = 2√3', () => {
  assertEq(E.ExactVal.fromSqrt(12n).toDisplay().text, '2√3');
});
test(4, 'Exact Engine', '√50 = 5√2', () => {
  assertEq(E.ExactVal.fromSqrt(50n).toDisplay().text, '5√2');
});
test(5, 'Exact Engine', '1/√2 rationalized = √2/2', () => {
  const res = E.ExactVal.fromInt(1).div(E.ExactVal.fromSqrt(2n));
  assertEq(res.toDisplay().text, '√2/2');
});
test(6, 'Exact Engine', 'sin(30°) = 1/2', () => {
  const r = E.exactTrig('sin', E.ExactVal.fromInt(30), 'DEG');
  assertEq(r.toDisplay().text, '1/2');
});
test(7, 'Exact Engine', 'cos(60°) = 1/2', () => {
  const r = E.exactTrig('cos', E.ExactVal.fromInt(60), 'DEG');
  assertEq(r.toDisplay().text, '1/2');
});
test(8, 'Exact Engine', 'sin(60°) = √3/2', () => {
  const r = E.exactTrig('sin', E.ExactVal.fromInt(60), 'DEG');
  assertEq(r.toDisplay().text, '√3/2');
});

// 9-14: Combinatorics, Log, Radicals HTML
test(9, 'Exact Engine', 'log10(100) = 2', () => {
  const r = E.exactLogBase(new E.ExactFrac(10n, 1n), new E.ExactFrac(100n, 1n));
  assertEq(r.toDisplay().text, '2');
});
test(10, 'Exact Engine', '30! BigInt exactness', () => {
  assertEq(E.factorialBig(30).toString(), '265252859812191058636308480000000');
});
test(11, 'Exact Engine', '12P3 = 1320', () => {
  assertEq(E.nPrBig(12, 3).toString(), '1320');
});
test(12, 'Exact Engine', '12C3 = 220', () => {
  assertEq(E.nCrBig(12, 3).toString(), '220');
});
test(13, 'Exact Engine', 'GCD(48, 18) = 6 & LCM(12, 18) = 36', () => {
  assertEq(E.gcdBig(48n, 18n).toString(), '6');
  assertEq(E.lcmBig(12n, 18n).toString(), '36');
});
test(14, 'Exact Engine', 'ExactVal.toDisplay() uses SVG radical hook with bar', () => {
  const h = E.ExactVal.fromSqrt(2n).toDisplay().html;
  assert(h.includes('mp-rad-svg') && h.includes('mp-rad-body'), 'Missing crisp radical SVG/body');
});

// 15-20: Parser, AST, Symbolic Diff & Exact Poly Integral
test(15, 'Parser', 'Parse implicit multiplication 2(3+4) = 14', () => {
  const ast = P.parseToAST('2(3+4)');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', vars: {} });
  assertEq(v.toDisplay().text, '14');
});
test(16, 'Parser', 'Parse exact 1/3 + 1/6 = 1/2', () => {
  const ast = P.parseToAST('1/3+1/6');
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', vars: {} });
  assertEq(v.toDisplay().text, '1/2');
});
test(17, 'Parser', 'Exact poly integral ∫₀¹ x² dx = 1/3', () => {
  const ast = P.parseToAST('x^2');
  const res = P.exactPolyIntegral(ast, new E.ExactFrac(0n, 1n), new E.ExactFrac(1n, 1n), 'x');
  assertEq(res.toDisplay().text, '1/3');
});
test(18, 'Parser', 'Symbolic derivative d/dx(x^3) simplifies to 3*x^2', () => {
  const d = P.diffExpr('x^3', 'x');
  assert(d.includes('3') && d.includes('x'), `Unexpected derivative: ${d}`);
});
test(19, 'Parser', 'Reject excessively long expression (>500 chars)', () => {
  let threw = false;
  try { P.parseToAST('1+'.repeat(260) + '1'); } catch (_) { threw = true; }
  assert(threw, 'Expected length limit error');
});
test(20, 'Parser', 'Mixed fraction evaluation 1⌟2⌟3 + 1/3 = 2', () => {
  const prep = P.preprocessExpr('1⌟2⌟3 + 1/3');
  const ast = P.parseToAST(prep);
  const v = P.evalASTExact(ast, { angleUnit: 'DEG', vars: {} });
  assertEq(v.toDisplay().text, '2');
});

// 21-28: Solvers (Linear, Poly, Inequality)
test(21, 'Solvers', 'Linear 2×2 unique solution', () => {
  const r = S.solveLinearSystem([[1, 1, 3], [1, -1, 1]], 2);
  assertEq(r.status, 'unique');
  assertEq(r.labels.join(','), '2,1');
});
test(22, 'Solvers', 'Linear 3×3 unique solution', () => {
  const r = S.solveLinearSystem([[1, 1, 1, 6], [2, -1, 1, 3], [1, 2, -1, 2]], 3);
  assertEq(r.status, 'unique');
  assertEq(r.labels.join(','), '1,2,3');
});
test(23, 'Solvers', 'Linear 6×6 identity system', () => {
  const aug = [];
  for (let i = 0; i < 6; i++) {
    const row = Array(7).fill(0);
    row[i] = 1;
    row[6] = i + 1;
    aug.push(row);
  }
  const r = S.solveLinearSystem(aug, 6);
  assertEq(r.status, 'unique');
  assertEq(r.labels.join(','), '1,2,3,4,5,6');
});
test(24, 'Solvers', 'Linear system detects no solution', () => {
  const r = S.solveLinearSystem([[1, 1, 2], [2, 2, 5]], 2);
  assertEq(r.status, 'no_solution');
});
test(25, 'Solvers', 'Linear system detects infinite solutions', () => {
  const r = S.solveLinearSystem([[1, 1, 2], [2, 2, 4]], 2);
  assertEq(r.status, 'infinite');
});
test(26, 'Solvers', 'Polynomial degree 2 roots (x-1)(x-2)=0', () => {
  const r = S.solvePolynomial([1, -3, 2]);
  const reals = r.roots.map(rt => Math.round(rt.re)).sort((a, b) => a - b);
  assertEq(reals.join(','), '1,2');
});
test(27, 'Solvers', 'Polynomial degree 3 roots (x-1)(x-2)(x-3)=0', () => {
  const r = S.solvePolynomial([1, -6, 11, -6]);
  const reals = r.roots.map(rt => Math.round(rt.re)).sort((a, b) => a - b);
  assertEq(reals.join(','), '1,2,3');
});
test(28, 'Solvers', 'Inequality (x-2)^2 > 0 => x ≠ 2', () => {
  const r = S.solveInequality([1, -4, 4], '>');
  assertEq(r, 'x ≠ 2');
});

// 29-33: Calculus, Matrix, Vector, Stats
test(29, 'Calculus', 'Numeric integral ∫₀^π sin(x) dx ≈ 2', () => {
  const r = S.computeNumericIntegral(Math.sin, 0, Math.PI);
  assertNear(r, 2, 1e-5);
});
test(30, 'Calculus', 'Numeric derivative d/dx(x^2) at x=3 ≈ 6', () => {
  const r = S.computeNumericDerivative((x) => x * x, 3);
  assertNear(r, 6, 1e-5);
});
test(31, 'Calculus', 'Limit sin(x)/x as x→0 ≈ 1', () => {
  const r = S.computeLimit((x) => Math.sin(x) / x, 0);
  assertEq(r.status, 'finite');
  assertNear(r.value, 1, 1e-4);
});
test(32, 'Matrix', 'det([[2,3],[1,4]]) = 5 and A⁻¹', () => {
  assertNear(S.matDet([[2, 3], [1, 4]]), 5, 1e-9);
  const inv = S.matInv([[2, 3], [1, 4]]);
  assertNear(inv[0][0], 0.8, 1e-9);
  assertNear(inv[1][1], 0.4, 1e-9);
});
test(33, 'Vector', 'dot/mag/cross 3D orthogonal basis', () => {
  assertNear(S.vecDot([1, 2, 3], [4, -5, 6]), 12, 1e-9);
  assertNear(S.vecMag([3, 4]), 5, 1e-9);
  const c = S.vecCross3([1, 0, 0], [0, 1, 0]);
  assertEq(c.join(','), '0,0,1');
});

// 34-36: Stats, Distribution, Chemistry
test(34, 'Stats', '1-Var stats [2,4,6,8]', () => {
  const parsed = S.parseStatListStrict('2,4,6,8');
  const st = S.calcStats1Var(parsed.values);
  assertNear(st.mean, 5, 1e-9);
  assertNear(st.sum, 20, 1e-9);
});
test(35, 'Distribution', 'InvBinom & InvPois valid ranges', () => {
  const b = S.invBinom(0.5, 10, 0.5);
  const p = S.invPois(0.5, 4);
  assert(b >= 4 && b <= 6, `Unexpected invBinom: ${b}`);
  assert(p >= 3 && p <= 5, `Unexpected invPois: ${p}`);
});
test(36, 'Chemistry', 'Molar mass H2SO4 ≈ 98.072 g/mol', () => {
  const el = {
    H: { z: 1, mass: 1.008, name: 'Hydrogen' },
    S: { z: 16, mass: 32.06, name: 'Sulfur' },
    O: { z: 8, mass: 15.999, name: 'Oxygen' }
  };
  const res = S.parseChemicalFormula('H2SO4', el);
  assertNear(res.molarMass, 98.072, 0.05);
});

// 37-40: Formatter & Extended Tools
test(37, 'Formatter', 'Do NOT force decimal origin 0.333333 into fraction', () => {
  const dec = E.ExactVal.fromFrac(new E.ExactFrac(333333n, 1000000n), false);
  const cycles = F.buildExactCycles(dec, 'NORM', 'math_math');
  assertEq(cycles.length, 1);
  assertEq(cycles[0].label, 'Dec');
});
test(38, 'Formatter', 'Recurring decimal 1/3 => 0.(3)', () => {
  assertEq(F.toRecurringDecBig(1n, 3n), '0.(3)');
});
test(39, 'Extended Tools', 'Unit conversion covers 9 categories and rejects NaN', () => {
  assertEq(X.UNIT_CATEGORIES.length, 9);
  const v = X.parseUnitValueStrict('123.45');
  assertNear(v, 123.45, 1e-9);
  assert(Number.isNaN(X.parseUnitValueStrict('abc')), 'Expected NaN for invalid unit value');
});
test(40, 'Extended Tools', 'Graph intersections: cross, tangent, skip asymptote', () => {
  const cross = X.findIntersections(x => x * x, x => x + 2, -5, 5);
  assertEq(cross.length, 2);
  const tang = X.findIntersections(x => x * x, x => 2 * x - 1, -5, 5);
  assert(tang.length === 1 && tang[0].type === 'tangent', 'Expected 1 tangent intersection');
  const asym = X.findIntersections(x => 1 / x, () => 0, -5, 5);
  assertEq(asym.length, 0);
});

const outPath = path.join(__dirname, 'test_results.json');
fs.writeFileSync(outPath, JSON.stringify({
  timestamp: new Date().toISOString(),
  version: 'v2.5.0',
  total: passed + failed,
  passed,
  failed,
  results
}, null, 2), 'utf8');

console.log(`Math Engine Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

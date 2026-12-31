'use strict';

const E = require('../modules/exact-engine.js');
globalThis.CasioExactEngine = E;
const P = require('../modules/parser.js');
const CF = require('../modules/calc-features.js');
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

function assertNear(actual, expected, tol = 1e-6, msg = '') {
  if (typeof actual !== 'number' || !Number.isFinite(actual) || Math.abs(actual - expected) > tol) {
    throw new Error(`${msg ? msg + ' — ' : ''}expected ~${expected}, got ${actual}`);
  }
}

function assertThrows(fn, pattern, msg) {
  let threw = false;
  try { fn(); } catch (e) {
    threw = true;
    if (pattern && !pattern.test(e.message || '')) {
      throw new Error(`${msg || 'Unexpected error'}: got "${e.message}"`);
    }
  }
  if (!threw) throw new Error(msg || 'Expected function to throw');
}

// 1-6: RECALL_VARS_580 & extractCalcVars
test(1, 'RECALL_VARS_580 has authentic 2x5 order A..F, M, x, y, z', () => {
  assertEq(CF.RECALL_VARS_580.join(','), 'A,B,C,D,E,F,M,x,y,z');
});

test(2, 'extractCalcVars detects single variable x+1', () => {
  assertEq(CF.extractCalcVars('x+1').join(','), 'x');
});

test(3, 'extractCalcVars preserves first-appearance order for A*x^2+B*x+C', () => {
  assertEq(CF.extractCalcVars('A*x^2+B*x+C').join(','), 'A,x,B,C');
});

test(4, 'extractCalcVars ignores function names, constants, Ans, ÷R, GCD/LCM', () => {
  assertEq(CF.extractCalcVars('sin(x)+cos(y)+Ans+pi+GCD(48,18)+LCM(12,18)').join(','), 'x,y');
  assertEq(CF.extractCalcVars('17÷R5').length, 0);
});

test(5, 'extractCalcVars ignores combinatorics nCr / nPr letters', () => {
  assertEq(CF.extractCalcVars('12C3+5P2').length, 0);
  assertEq(CF.extractCalcVars('C+x').join(','), 'C,x');
});

test(6, 'extractCalcVars ignores dummy x inside int/sum/prod bodies', () => {
  assertEq(CF.extractCalcVars('int(x^2,0,1)').length, 0);
  assertEq(CF.extractCalcVars('sum(x,1,5)+A').join(','), 'A');
  assertEq(CF.extractCalcVars('prod(x,1,4)').length, 0);
});

// 7-12: solveNewton (with initial guess respect & L-R residual)
const evalSimple = (expr, xVal) => {
  const s = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
    .replace(/sin\(/g, '__sind(')
    .replace(/\^/g, '**')
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2');
  const __sind = (d) => Math.sin(d * Math.PI / 180);
  // eslint-disable-next-line no-new-func
  return Function('x', '__sind', `"use strict"; return (${s});`)(xVal, __sind);
};

test(7, 'solveNewton solves linear 2*x=6 -> x=3, L-R=0', () => {
  const r = CF.solveNewton('2*x=6', evalSimple, 5, 'x');
  assert(r.ok, 'Expected ok');
  assertEq(r.root, 3);
  assertEq(r.residual, 0);
});

test(8, 'solveNewton respects guess 0 on x^2-5*x+6=0 -> x=2', () => {
  const r = CF.solveNewton('x^2-5*x+6=0', evalSimple, 0, 'x');
  assert(r.ok, 'Expected ok');
  assertEq(r.root, 2);
  assertEq(r.residual, 0);
});

test(9, 'solveNewton respects guess 10 on x^2-5*x+6=0 -> x=3', () => {
  const r = CF.solveNewton('x^2-5*x+6=0', evalSimple, 10, 'x');
  assert(r.ok, 'Expected ok');
  assertEq(r.root, 3);
  assertEq(r.residual, 0);
});

test(10, 'solveNewton solves trig sin(x)=0.5 (DEG) -> x=30', () => {
  const r = CF.solveNewton('sin(x)=0.5', evalSimple, 20, 'x');
  assert(r.ok, 'Expected ok');
  assertNear(r.root, 30, 1e-5);
  assertNear(r.residual, 0, 1e-8);
});

test(11, 'solveNewton solves implicit =0 expression 2*x-10 -> x=5', () => {
  const r = CF.solveNewton('2*x-10', evalSimple, 0, 'x');
  assert(r.ok, 'Expected ok');
  assertEq(r.root, 5);
  assertEq(r.residual, 0);
});

test(12, 'solveNewton returns ok:false for unsolvable x^2+1=0', () => {
  const r = CF.solveNewton('x^2+1=0', evalSimple, 0, 'x');
  assertEq(r.ok, false);
});

// 13-18: factorPrime (FACT)
test(13, 'factorPrime(120) = 2³×3×5 with HTML superscript', () => {
  const r = CF.factorPrime(120);
  assert(r.ok);
  assertEq(r.text, '2³×3×5');
  assertEq(r.html, '2<sup class="mp-sup">3</sup>×3×5');
  assertEq(r.isPrime, false);
});

test(14, 'factorPrime(17) identifies prime number', () => {
  const r = CF.factorPrime(17);
  assert(r.ok && r.isPrime && r.text === '17');
});

test(15, 'factorPrime(360) = 2³×3²×5', () => {
  const r = CF.factorPrime(360);
  assertEq(r.text, '2³×3²×5');
});

test(16, 'factorPrime(-72) = −2³×3²', () => {
  const r = CF.factorPrime(-72);
  assertEq(r.text, '−2³×3²');
});

test(17, 'factorPrime(1) and factorPrime(0) return ok with plain text', () => {
  assertEq(CF.factorPrime(1).text, '1');
  assertEq(CF.factorPrime(0).text, '0');
});

test(18, 'factorPrime rejects non-integers (2.5)', () => {
  assertEq(CF.factorPrime(2.5).ok, false);
});

// 19-22: computeDivRem (÷R)
test(19, 'computeDivRem(17, 5) = "3, R=2" with primary=3', () => {
  const r = CF.computeDivRem(17, 5);
  assertEq(r.quotient, 3);
  assertEq(r.remainder, 2);
  assertEq(r.primary, 3);
  assertEq(r.text, '3, R=2');
});

test(20, 'computeDivRem(20, 4) = "5, R=0"', () => {
  assertEq(CF.computeDivRem(20, 4).text, '5, R=0');
});

test(21, 'computeDivRem(17, 0) throws Math ERROR: Chia cho 0', () => {
  assertThrows(() => CF.computeDivRem(17, 0), /Chia cho 0/);
});

test(22, 'computeDivRem(17.5, 5) throws Math ERROR', () => {
  assertThrows(() => CF.computeDivRem(17.5, 5), /Math ERROR/);
});

// 23-25: computeGcd & computeLcm
test(23, 'computeGcd(48, 18) = 6 and computeGcd(0, 9) = 9', () => {
  assertEq(CF.computeGcd(48, 18), 6);
  assertEq(CF.computeGcd(0, 9), 9);
  assertEq(CF.computeGcd(-48, 18), 6);
});

test(24, 'computeLcm(12, 18) = 36 and computeLcm(0, 5) = 0', () => {
  assertEq(CF.computeLcm(12, 18), 36);
  assertEq(CF.computeLcm(0, 5), 0);
});

test(25, 'computeGcd/computeLcm reject non-integers', () => {
  assertThrows(() => CF.computeGcd(4.5, 2), /Math ERROR/);
  assertThrows(() => CF.computeLcm(4, 2.2), /Math ERROR/);
});

// 26-28: Uppercase GCD/LCM in parser, exact Ans, and atomic cursor move
test(26, 'Parser evaluates uppercase GCD(48,18)=6 and LCM(12,18)=36', () => {
  assertEq(P.evalASTExact(P.parseToAST('GCD(48,18)'), {}).toDisplay().text, '6');
  assertEq(P.evalASTExact(P.parseToAST('LCM(12,18)'), {}).toDisplay().text, '36');
});

test(27, 'Exact Ans propagation: (1/3) stored as Ans, Ans*3 = 1 exact', () => {
  const ans = P.evalASTExact(P.parseToAST('(1)/(3)'), { angleUnit: 'DEG', varsMap: {} });
  const prod = P.evalASTExact(P.parseToAST('Ans*3'), { angleUnit: 'DEG', varsMap: { Ans: ans } });
  assertEq(prod.toDisplay().text, '1');
});

test(28, 'MathPrintEditor treats GCD( and LCM( as atomic cursor tokens', () => {
  assertEq(MP.moveCursor('GCD(48,18)', 0, 'RIGHT').cursor, 4);
  assertEq(MP.moveCursor('LCM(12,18)', 4, 'LEFT').cursor, 0);
});

console.log(`Step 3 Calc Features Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

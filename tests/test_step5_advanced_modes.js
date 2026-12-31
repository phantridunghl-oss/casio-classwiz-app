'use strict';

const AM = require('../modules/advanced-modes.js');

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
  if (!threw) throw new Error(msg || 'Expected throw');
}

const evalPoly = (ex, x) => {
  const s = ex.replace(/\^/g, '**').replace(/(\d)x/g, '$1*x');
  // eslint-disable-next-line no-new-func
  return Function('x', `"use strict"; return (${s});`)(x);
};

// 1-6: Table mode (MENU 8)
test(1, 'buildTableRows f(x)=x^2-1, g(x)=2*x on [0,4] step 1', () => {
  const out = AM.buildTableRows('x^2-1', '2*x', 0, 4, 1, evalPoly);
  assertEq(out.hasG, true);
  assertEq(out.rows.length, 5);
  assertEq(out.rows[0].fx, '−1');
  assertEq(out.rows[0].gx, '0');
  assertEq(out.rows[2].fx, '3');
  assertEq(out.rows[2].gx, '4');
  assertEq(out.rows[4].fx, '15');
  assertEq(out.rows[4].gx, '8');
});

test(2, 'buildTableRows single-function mode when g(x) blank', () => {
  const out = AM.buildTableRows('x+1', '', 1, 3, 1, evalPoly);
  assertEq(out.hasG, false);
  assertEq(out.rows.length, 3);
  assertEq(out.rows[1].gx, '—');
});

test(3, 'buildTableRows avoids float drift on step 0.1', () => {
  const out = AM.buildTableRows('x', '', 0, 0.5, 0.1, evalPoly);
  assertEq(out.rows.length, 6);
  assertEq(out.rows[3].x, '0.3');
  assertEq(out.rows[5].x, '0.5');
});

test(4, 'buildTableRows rejects step <= 0', () => {
  assertThrows(() => AM.buildTableRows('x', '', 0, 5, 0, evalPoly), /Step ERROR/);
  assertThrows(() => AM.buildTableRows('x', '', 0, 5, -1, evalPoly), /Step ERROR/);
});

test(5, 'buildTableRows rejects end < start and >100 rows', () => {
  assertThrows(() => AM.buildTableRows('x', '', 5, 1, 1, evalPoly), /Range ERROR/);
  assertThrows(() => AM.buildTableRows('x', '', 0, 200, 1, evalPoly), /Range ERROR/);
});

test(6, 'buildTableRows handles domain errors per row without crashing', () => {
  const out = AM.buildTableRows('1/x', '', -1, 1, 1, (ex, x) => {
    if (x === 0) throw new Error('Math ERROR');
    return 1 / x;
  });
  assertEq(out.rows[0].fx, '−1');
  assertEq(out.rows[1].fx, 'ERR');
  assertEq(out.rows[2].fx, '1');
});

// 7-13: Base-N conversion & bitwise
test(7, 'computeBaseConvert 255 DEC -> FF HEX / 11111111 BIN / 377 OCT', () => {
  const r = AM.computeBaseConvert('255', 10);
  assert(r.ok);
  assertEq(r.dec, '255');
  assertEq(r.hex, 'FF');
  assertEq(r.bin, '11111111');
  assertEq(r.oct, '377');
});

test(8, 'computeBaseConvert AB HEX -> 171 DEC', () => {
  const r = AM.computeBaseConvert('AB', 16);
  assert(r.ok);
  assertEq(r.dec, '171');
  assertEq(r.bin, '10101011');
});

test(9, 'computeBaseConvert rejects invalid digits per base', () => {
  assertEq(AM.computeBaseConvert('2', 2).ok, false);
  assertEq(AM.computeBaseConvert('8', 8).ok, false);
  assertEq(AM.computeBaseConvert('A', 10).ok, false);
  assertEq(AM.computeBaseConvert('G', 16).ok, false);
});

test(10, 'evalBaseBitwise FF AND 0F HEX = F', () => {
  const r = AM.evalBaseBitwise('FF', '0F', 16, 'AND');
  assert(r.ok);
  assertEq(r.out, 'F');
  assertEq(r.dec, '15');
});

test(11, 'evalBaseBitwise 1010 XOR 1100 BIN = 110', () => {
  const r = AM.evalBaseBitwise('1010', '1100', 2, 'XOR');
  assert(r.ok);
  assertEq(r.out, '110');
});

test(12, 'evalBaseBitwise OR and NOT', () => {
  assertEq(AM.evalBaseBitwise('1010', '0101', 2, 'OR').out, '1111');
  assertEq(AM.evalBaseBitwise('0', '', 16, 'NOT').hex, 'FFFFFFFF');
});

test(13, 'evalBaseBitwise DIV by zero returns ok:false Math ERROR', () => {
  const r = AM.evalBaseBitwise('10', '0', 10, 'DIV');
  assertEq(r.ok, false);
  assertEq(r.out, 'Math ERROR');
});

// 14-16: Complex helpers
test(14, 'computeComplexParts(3, 4, DEG) -> abs=5, arg≈53.1301, conj=3-4i', () => {
  const c = AM.computeComplexParts(3, 4, 'DEG');
  assertNear(c.abs, 5, 1e-9);
  assertNear(c.arg, 53.13010235, 1e-5);
  assertEq(c.re, 3);
  assertEq(c.im, 4);
  assertEq(c.conjRe, 3);
  assertEq(c.conjIm, -4);
});

test(15, 'computeComplexParts(0, 1, RAD) -> arg = π/2', () => {
  const c = AM.computeComplexParts(0, 1, 'RAD');
  assertNear(c.abs, 1, 1e-9);
  assertNear(c.arg, Math.PI / 2, 1e-9);
});

test(16, 'computeComplexParts(-1, 0, GRA) -> arg = 200', () => {
  const c = AM.computeComplexParts(-1, 0, 'GRA');
  assertNear(c.arg, 200, 1e-9);
});

// 17-19: Statistics 1-Var Full (Casio quartiles)
test(17, 'computeStat1VarFull([2,4,6,8]) -> exact summary', () => {
  const st = AM.computeStat1VarFull([2, 4, 6, 8]);
  assertEq(st.n, 4);
  assertNear(st.sum, 20, 1e-9);
  assertNear(st.mean, 5, 1e-9);
  assertNear(st.sumSq, 120, 1e-9);
  assertNear(st.sigma, Math.sqrt(5), 1e-9);
  assertNear(st.sx, Math.sqrt(20 / 3), 1e-9);
  assertNear(st.q1, 3, 1e-9);
  assertNear(st.med, 5, 1e-9);
  assertNear(st.q3, 7, 1e-9);
  assertEq(st.min, 2);
  assertEq(st.max, 8);
});

test(18, 'computeStat1VarFull([4,7,8,5,9,10,6]) -> odd length exclusive quartiles', () => {
  const st = AM.computeStat1VarFull([4, 7, 8, 5, 9, 10, 6]);
  assertEq(st.n, 7);
  assertNear(st.mean, 7, 1e-9);
  assertNear(st.med, 7, 1e-9);
  assertNear(st.q1, 5, 1e-9);
  assertNear(st.q3, 9, 1e-9);
});

test(19, 'computeStat1VarFull handles empty array safely', () => {
  assertEq(AM.computeStat1VarFull([]), null);
});

// 20-25: 4-Page fx-580VN X SETUP schema
test(20, 'SETUP_PAGE_COUNT is 4', () => {
  assertEq(AM.SETUP_PAGE_COUNT, 4);
  assertEq(AM.SETUP_PAGES_580.length, 4);
});

test(21, 'SETUP page 1 has 4 core calc items', () => {
  const p = AM.getSetupPage(0, 'vi');
  assertEq(p.page, 0);
  assertEq(p.totalPages, 4);
  assertEq(p.items.length, 4);
  assert(p.items[0][1].includes('Nhập/Xuất'));
  assert(p.items[1][1].includes('Đơn vị góc'));
  assert(p.items[2][1].includes('Định dạng số'));
  assert(p.items[3][1].includes('Ký hiệu kỹ thuật'));
});

test(22, 'SETUP page 2 has Frac, Complex, Stat, Eq/Func', () => {
  const p = AM.getSetupPage(1, 'vi');
  assertEq(p.items.length, 4);
  assert(p.items[0][1].includes('phân số'));
  assert(p.items[1][1].includes('Số phức'));
  assert(p.items[2][1].includes('Thống kê'));
  assert(p.items[3][1].includes('PT / Hệ PT'));
});

test(23, 'SETUP page 3 has Table, Recurring Dec, Decimal Mark, Digit Sep', () => {
  const p = AM.getSetupPage(2, 'vi');
  assertEq(p.items.length, 4);
  assert(p.items[0][1].includes('Bảng giá trị'));
  assert(p.items[1][1].includes('thập phân TH'));
  assert(p.items[2][1].includes('Dấu thập phân'));
  assert(p.items[3][1].includes('Dấu cách 3 chữ số'));
});

test(24, 'SETUP page 4 has Language, Contrast, Reset', () => {
  const p = AM.getSetupPage(3, 'vi');
  assertEq(p.items.length, 3);
  assert(p.items[0][1].includes('Ngôn ngữ'));
  assert(p.items[1][1].includes('Sáng/tối'));
  assert(p.items[2][1].includes('Cài đặt lại'));
});

test(25, 'getSetupPage wraps negative and overflow indices cleanly', () => {
  assertEq(AM.getSetupPage(-1, 'en').page, 3);
  assertEq(AM.getSetupPage(4, 'en').page, 0);
  assert(AM.getSetupPage(0, 'en').items[0][1].includes('Input/Output'));
});

console.log(`Step 5 Advanced Modes Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

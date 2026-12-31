const assert = require('assert');
const fs = require('fs');
const path = require('path');

const CasioSolvers = require('../modules/solvers.js');
const CasioEqIneqUI = require('../modules/eq-ineq-ui.js');
const CasioAdvancedModes = require('../modules/advanced-modes.js');
const CasioInputManager = require('../modules/input-manager.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  PASS:', name);
  } catch (err) {
    console.error('  FAIL:', name, '-', err.message);
    process.exitCode = 1;
  }
}

console.log('=== Step 5 In-LCD Modes Tests ===');

test('MENU (APPS_580) has 12 modes and appOvMap.table === table_f', () => {
  const m = html.match(/const APPS_580 = \[([\s\S]*?)\];/);
  assert(m, 'APPS_580 should be defined');
  const ids = [...m[1].matchAll(/id:\s*'([^']+)'/g)].map(x => x[1]);
  assert.strictEqual(ids.length, 12, 'fx-580VN X should have 12 MENU apps');
  ['calc', 'cmplx', 'base', 'matrix', 'vector', 'stat', 'dist', 'table', 'eq', 'ineq', 'verify', 'ratio'].forEach(id => {
    assert(ids.includes(id), `APPS_580 missing ${id}`);
  });
  assert(html.includes("table: 'table_f'"), 'appOvMap.table should return to table_f');
  assert(!html.includes("table: 'table_in'"), 'appOvMap.table should not return to legacy table_in');
});

test('State defaults include matLastOp, vecLastOp, baseLastOp', () => {
  assert(html.includes("matLastOp: 'det'"), 'matLastOp default missing');
  assert(html.includes("vecLastOp: 'dot'"), 'vecLastOp default missing');
  assert(html.includes("baseLastOp: ''"), 'baseLastOp default missing');
});

test('Equation Poly deg 2-4 exact radical + extremum + System 2-4 unknowns', () => {
  const p2 = CasioSolvers.solvePolynomial([1, -3, 2]);
  assert.strictEqual(p2.status, 'ok');
  assert.deepStrictEqual(p2.roots.map(r => r.re).sort((a, b) => a - b), [1, 2]);

  const uiP2 = CasioEqIneqUI.buildPolyResultPages([1, -3, 2], 'vi', (x) => String(x));
  assert(uiP2.some(it => it.label && it.label.includes('x₁')), 'Should include x₁');
  assert(uiP2.some(it => it.label && it.label.includes('x₂')), 'Should include x₂');
  assert(uiP2.some(it => /GTNN|Min|Cực tiểu/.test((it.top || '') + (it.label || ''))), 'Should include extremum for quadratic');

  const p2Rad = CasioEqIneqUI.buildPolyResultPages([1, 0, -2], 'vi', (x) => x.toFixed(4));
  assert(p2Rad.some(it => it.html && it.html.includes('mp-rad')), 'Should render exact radical HTML');
  assert(p2Rad.some(it => it.decText && it.decText.includes('1.414')), 'Should include decimal toggle text');

  const p3 = CasioSolvers.solvePolynomial([1, -6, 11, -6]);
  assert.strictEqual(p3.status, 'ok');
  assert.strictEqual(p3.roots.length, 3);

  const p4 = CasioSolvers.solvePolynomial([1, 0, -5, 0, 4]);
  assert.strictEqual(p4.status, 'ok');
  assert.strictEqual(p4.roots.length, 4);

  const s2 = CasioSolvers.solveLinearSystem([[2, 1, 5], [1, -1, 1]], 2);
  assert.strictEqual(s2.status, 'unique');
  assert(Math.abs(s2.values[0] - 2) < 1e-9 && Math.abs(s2.values[1] - 1) < 1e-9);

  const s3 = CasioSolvers.solveLinearSystem([[1, 1, 1, 6], [0, 2, 5, -4], [2, 5, -1, 27]], 3);
  assert.strictEqual(s3.status, 'unique');
  assert(Math.abs(s3.values[0] - 5) < 1e-6);

  const s4 = CasioSolvers.solveLinearSystem([
    [1, 0, 0, 0, 1],
    [0, 1, 0, 0, 2],
    [0, 0, 1, 0, 3],
    [0, 0, 0, 1, 4]
  ], 4);
  assert.strictEqual(s4.status, 'unique');
  assert.deepStrictEqual(s4.values.map(v => Math.round(v)), [1, 2, 3, 4]);
});

test('Inequality deg 2-4 solver + UP/DOWN cell navigation in index.html', () => {
  const res2 = CasioEqIneqUI.buildInequalityResult([1, -5, 6], '>', 'vi', (x) => String(x));
  assert(res2.text.includes('2') && res2.text.includes('3'), 'Quadratic ineq should give x<2, 3<x');

  const res3 = CasioEqIneqUI.buildInequalityResult([1, 0, -1, 0], '>', 'vi', (x) => String(x));
  assert(res3.text.includes('−1') && res3.text.includes('1'), 'Cubic ineq should include −1 and 1');

  const res4 = CasioEqIneqUI.buildInequalityResult([1, 0, -5, 0, 4], '<', 'vi', (x) => String(x));
  assert(res4.text.includes('−2') && res4.text.includes('2'), 'Quartic ineq should include −2 and 2');

  assert(html.includes("if (key === 'DOWN' && cnt >= 4 && state.ineqCur < 3)"), 'ineq DOWN nav missing');
  assert(html.includes("if (key === 'UP' && cnt >= 4 && state.ineqCur >= 3)"), 'ineq UP nav missing');
  assert(html.includes("if (key === 'FORMAT') { state.ineqResDec = !state.ineqResDec; render(); return; }"), 'ineq S⇔D toggle missing');
});

test('Table flow (f/g/range/res) + extra scientific keys + buildTableRows', () => {
  assert(html.includes("EXP:'*10^('"), 'Table tMap should include EXP');
  assert(html.includes("LOGB:'10^('"), 'Table sMapT should include LOGB');
  assert(html.includes("LN:'e^('"), 'Table sMapT should include LN');
  const tbl = CasioAdvancedModes.buildTableRows(
    'x^2-1', '2*x', -1, 2, 1,
    (expr, x) => expr === 'x^2-1' ? x * x - 1 : 2 * x,
    (n) => String(n)
  );
  assert.strictEqual(tbl.hasG, true);
  assert.strictEqual(tbl.rows.length, 4);
  assert.strictEqual(tbl.rows[0].x, '-1');
  assert.strictEqual(tbl.rows[0].fx, '0');
  assert.strictEqual(tbl.rows[0].gx, '-2');
  assert.strictEqual(tbl.rows[3].x, '2');
  assert.strictEqual(tbl.rows[3].fx, '3');
  assert.strictEqual(tbl.rows[3].gx, '4');
});

test('Matrix & Vector replace-on-nav, EXE lastOp trigger, and responsive var(--px) layout', () => {
  assert(html.includes("const REPLACE_ON_NAV_OVERLAYS = new Set(['matrix', 'vector', 'ratio', 'dist', 'base']);"), 'REPLACE_ON_NAV_OVERLAYS missing');
  assert(html.includes("else if (ov === 'matrix') runOverlayAction('mat_op:' + (state.matLastOp || 'det'));"), 'matrix EXE trigger missing');
  assert(html.includes("else if (ov === 'vector') runOverlayAction('vec_op:' + (state.vecLastOp || 'dot'));"), 'vector EXE trigger missing');
  assert(html.includes("state.matLastOp = op;"), 'matLastOp update missing');
  assert(html.includes("state.vecLastOp = op;"), 'vecLastOp update missing');
  const ovFn = html.slice(html.indexOf('function buildOverlayHtml()'));
  const matStart = ovFn.indexOf("if (state.overlay === 'matrix')");
  const vecStart = ovFn.indexOf("if (state.overlay === 'vector')");
  const matBlock = ovFn.slice(matStart, vecStart);
  assert(matBlock.length > 100, 'matrix overlay block should be found');
  assert(!matBlock.includes('font-size:10px'), 'matrix overlay should not hardcode font-size:10px');
  assert(matBlock.includes('var(--px)'), 'matrix overlay should use var(--px)');
});

test('No dual-inverted hardcoded focus class on ov-base-v1, ov-ver-lhs, ov-solver-in', () => {
  assert(!html.includes('id="ov-base-v1" class="ov-input focus"'), 'ov-base-v1 must not hardcode focus');
  assert(!html.includes('id="ov-ver-lhs" class="ov-input focus"'), 'ov-ver-lhs must not hardcode focus');
  assert(!html.includes('id="ov-solver-in" class="ov-input focus"'), 'ov-solver-in must not hardcode focus');
  assert(html.includes("const focused = lcdOv.querySelector('.focus, .casio-active-field');"), 'render() should scroll .casio-active-field into view');
  assert(html.includes("const innerGrid = focused.closest('.menu-580-grid, .home-880-grid');"), 'render() should scroll active MENU/HOME tile into view inside its grid');
});

test('Base-N shortcuts, conversions, and bitwise ops', () => {
  assert(html.includes('const bKey = { SQ: 10, POW: 16, LOGB: 2, LN: 8 }[key];'), 'Base-N hardware shortcuts missing');
  assert(html.includes('state.baseLastOp = op;'), 'baseLastOp update missing');
  const bc = CasioAdvancedModes.computeBaseConvert('255', 10);
  assert.strictEqual(bc.ok, true);
  assert.strictEqual(bc.hex, 'FF');
  assert.strictEqual(bc.bin, '11111111');
  assert.strictEqual(bc.oct, '377');
  assert.strictEqual((255 & 15).toString(10), '15');
  assert.strictEqual(CasioInputManager.resolveKeyText('NEG', { baseFrom: 16 }).text, 'A');
  assert.strictEqual(CasioInputManager.resolveKeyText('TAN', { baseFrom: 16 }).text, 'F');
  assert.strictEqual(CasioInputManager.resolveKeyText('9', { baseFrom: 2 }).valid, false);
});

test('Stat 1-Var full summary + Complex OPTN menu + SETUP 4 pages', () => {
  const st = CasioAdvancedModes.computeStat1VarFull([2, 4, 6, 8]);
  assert.strictEqual(st.n, 4);
  assert.strictEqual(st.mean, 5);
  assert.strictEqual(st.sum, 20);
  assert.strictEqual(st.med, 5);

  assert(html.includes("OPTN (CMPLX)"), 'OPTN (CMPLX) title missing');
  assert(html.includes("['cmplx_to_polar', '5: ▶ r∠θ']"), 'Complex polar option missing');
  assert(html.includes("if (key === 'ENG' && !state.alpha && !state.shift && state.app === 'cmplx' && !is880Family())"), 'ENG -> i in Complex missing');

  assert.strictEqual(CasioAdvancedModes.SETUP_PAGE_COUNT, 4);
  for (let p = 0; p < 4; p++) {
    const pg = CasioAdvancedModes.getSetupPage(p, 'vi');
    assert(pg.items && pg.items.length >= 2, `SETUP page ${p + 1} should have items`);
  }
  assert(html.includes("if (state.overlay === 'settings_contrast')"), 'Contrast overlay missing');
});

console.log(`=== Step 5 In-LCD Modes: ${passed} passed ===`);

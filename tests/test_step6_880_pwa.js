'use strict';

const fs = require('fs');
const path = require('path');

const U = require('../modules/classwiz-880.js');
const CF = require('../modules/calc-features.js');

const repoRoot = path.resolve(__dirname, '..');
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

// 1-5: formatDMS
test(1, 'formatDMS(1.5) => 1°30′0″', () => {
  assertEq(U.formatDMS(1.5), '1°30′0″');
});

test(2, 'formatDMS(-2.25) => −2°15′0″', () => {
  assertEq(U.formatDMS(-2.25), '−2°15′0″');
});

test(3, 'formatDMS(0) => 0°0′0″', () => {
  assertEq(U.formatDMS(0), '0°0′0″');
});

test(4, 'formatDMS carries seconds overflow cleanly', () => {
  assertEq(U.formatDMS(1 + 59 / 60 + 59.999 / 3600), '2°0′0″');
});

test(5, 'formatDMS rejects non-finite values', () => {
  assertEq(U.formatDMS(NaN), null);
  assertEq(U.formatDMS(Infinity), null);
});

// 6-9: formatEng
test(6, 'formatEng(1200) => 1.2×10^3', () => {
  assertEq(U.formatEng(1200), '1.2×10^3');
});

test(7, 'formatEng(0.0045) => 4.5×10^−3', () => {
  assertEq(U.formatEng(0.0045), '4.5×10^−3');
});

test(8, 'formatEng(-5000000) => −5×10^6', () => {
  assertEq(U.formatEng(-5000000), '−5×10^6');
});

test(9, 'formatEng(0) and NaN return null', () => {
  assertEq(U.formatEng(0), null);
  assertEq(U.formatEng(NaN), null);
});

// 10-16: buildFormatMenu880
test(10, 'buildFormatMenu880 for (1+2√3)/2 includes std/dec/dms/eng without fact', () => {
  const val = (1 + 2 * Math.sqrt(3)) / 2;
  const items = U.buildFormatMenu880({
    rawVal: val,
    cycles: [
      { label: 'Std', text: '(1+2√3)/2', html: '<span>frac</span>', exact: true },
      { label: 'Dec', text: '2.232050808', html: null, exact: false }
    ],
    lang: 'vi',
    isPlus: false,
    factorPrimeFn: CF.factorPrime
  });
  const ids = items.map(i => i.id);
  assert(ids.includes('std'), 'missing std');
  assert(ids.includes('dec'), 'missing dec');
  assert(ids.includes('dms'), 'missing dms');
  assert(ids.includes('eng'), 'missing eng');
  assert(!ids.includes('fact'), 'non-integer should not have fact');
  assertEq(items[0].text, '(1+2√3)/2');
  assertEq(items[1].text, '2.232050808');
});

test(11, 'buildFormatMenu880 for integer 120 includes FACT => 2³×3×5', () => {
  const items = U.buildFormatMenu880({
    rawVal: 120,
    cycles: [{ label: 'Std', text: '120', html: null, exact: true }],
    lang: 'vi',
    isPlus: false,
    factorPrimeFn: CF.factorPrime
  });
  const fact = items.find(i => i.id === 'fact');
  assert(fact, 'expected fact item');
  assertEq(fact.text, '2³×3×5');
  assertEq(fact.hint, 'FACT');
});

test(12, 'buildFormatMenu880 for 7/3 includes mix and imp', () => {
  const items = U.buildFormatMenu880({
    rawVal: 7 / 3,
    cycles: [
      { label: 'Std', text: '7/3', html: null, exact: true },
      { label: 'a b/c', text: '2 1/3', html: null, exact: true },
      { label: 'Dec', text: '2.333333333', html: null, exact: false }
    ],
    lang: 'vi'
  });
  const mix = items.find(i => i.id === 'mix');
  const imp = items.find(i => i.id === 'imp');
  assert(mix && mix.text === '2 1/3', 'expected mix 2 1/3');
  assert(imp && imp.text === '7/3', 'expected imp 7/3');
});

test(13, 'buildFormatMenu880 for 1/3 includes recurring decimal 0.(3)', () => {
  const items = U.buildFormatMenu880({
    rawVal: 1 / 3,
    cycles: [
      { label: 'Std', text: '1/3', html: null, exact: true },
      { label: 'Dec', text: '0.3333333333', html: null, exact: false },
      { label: '0.(a)', text: '0.(3)', html: null, exact: false }
    ],
    lang: 'en'
  });
  const rec = items.find(i => i.id === 'rec');
  assert(rec && rec.text === '0.(3)', 'expected recurring decimal 0.(3)');
  assertEq(items[0].label, 'Standard');
});

test(14, 'buildFormatMenu880 deduplicates ids and handles zero', () => {
  const items = U.buildFormatMenu880({ rawVal: 0, cycles: [], lang: 'vi', factorPrimeFn: CF.factorPrime });
  const ids = items.map(i => i.id);
  assertEq(new Set(ids).size, ids.length, 'duplicate ids');
  assert(!ids.includes('eng'), 'zero should not have eng');
  assert(!ids.includes('fact'), 'zero should not have fact');
});

// 15-17: buildToolsMenu880
test(15, 'buildToolsMenu880 for fx880 Standard includes CALC and core tools', () => {
  const items = U.buildToolsMenu880({ app: 'calc', model: 'fx880', lang: 'vi' });
  const acts = items.map(i => i[0]);
  assert(acts.includes('calc_open'), 'missing calc_open');
  assert(acts.includes('ins:='), 'missing ins:=');
  assert(acts.includes('open_conv'), 'missing open_conv');
  assert(acts.includes('open_const'), 'missing open_const');
  assert(acts.includes('open_cat'), 'missing open_cat');
  assert(items[0][1].startsWith('1: '), 'expected numbered label');
});

test(16, 'buildToolsMenu880 for fx880 in cmplx puts cmplx_toggle first', () => {
  const items = U.buildToolsMenu880({ app: 'cmplx', model: 'fx880', lang: 'vi' });
  assertEq(items[0][0], 'cmplx_toggle');
});

test(17, 'buildToolsMenu880 for fx880plus includes SOLVE, CALC, FACT, Matrix, Vector', () => {
  const items = U.buildToolsMenu880({ app: 'calc', model: 'fx880plus', lang: 'en' });
  const acts = items.map(i => i[0]);
  assert(acts.includes('solve_open'), 'missing solve_open');
  assert(acts.includes('calc_open'), 'missing calc_open');
  assert(acts.includes('run_fact'), 'missing run_fact');
  assert(acts.includes('cmplx_toggle'), 'missing cmplx_toggle');
  assert(acts.includes('app:matrix'), 'missing app:matrix');
  assert(acts.includes('app:vector'), 'missing app:vector');
  assertEq(items.length, 10);
  assert(items[9][1].startsWith('0: '), '10th item should be keyed 0:');
});

// 18-22: PWA & Bundle Integrity Checks
const swSrc = fs.readFileSync(path.join(repoRoot, 'sw.js'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const moduleFiles = fs.readdirSync(path.join(repoRoot, 'modules')).filter(f => f.endsWith('.js')).sort();

test(18, 'sw.js uses cache name casio-classwiz-v4.0.0', () => {
  assert(swSrc.includes("const CACHE_NAME = 'casio-classwiz-v4.0.0';"), 'sw.js cache name mismatch');
  assert(!swSrc.includes('v3.0.0'), 'found stale v3.0.0 in sw.js');
});

test(19, 'sw.js ASSETS_TO_CACHE includes all module files', () => {
  assert(moduleFiles.length >= 11, `expected >= 11 modules, got ${moduleFiles.length}`);
  moduleFiles.forEach(f => {
    assert(swSrc.includes(`./modules/${f}`), `sw.js missing ./modules/${f}`);
  });
});

test(20, 'index.html embeds every module file via data-module', () => {
  moduleFiles.forEach(f => {
    assert(htmlSrc.includes(`data-module="${f}"`), `index.html missing <script data-module="${f}">`);
  });
});

test(21, 'index.html defines APP_VERSION v4.0.0 and no stale v3.0.0 or v2.5.0 badge', () => {
  assert(htmlSrc.includes("const APP_VERSION = 'v4.0.0';"), 'APP_VERSION not v4.0.0');
  assert(!htmlSrc.includes('v2.5.0'), 'found stale v2.5.0 in index.html');
  assert(!htmlSrc.includes('v3.0.0'), 'found stale v3.0.0 in index.html');
});

test(22, 'index.html contains format_menu and getToolsList880 wiring', () => {
  assert(htmlSrc.includes("state.overlay === 'format_menu'"), 'missing format_menu overlay');
  assert(htmlSrc.includes("act.startsWith('fmt880_pick:')"), 'missing fmt880_pick action');
  assert(htmlSrc.includes('function getToolsList880()'), 'missing getToolsList880 helper');
  assert(htmlSrc.includes("if (is880Family()) cats.push(['atomic'"), 'missing Periodic Table for 880 family');
});

// 23-28: Final Step 6 Sync Checks
const readmeSrc = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');

test(23, 'buildToolsMenu880 for fx880 includes undo_calc', () => {
  const items = U.buildToolsMenu880({ app: 'calc', model: 'fx880', lang: 'vi' });
  const acts = items.map(i => i[0]);
  assert(acts.includes('undo_calc'), 'fx880 TOOLS missing undo_calc');
  assert(htmlSrc.includes("else if (act === 'undo_calc')"), 'index.html missing undo_calc handler');
});

test(24, 'lbl-off-pill uses pale-gold styling instead of blue #2563eb', () => {
  const m = htmlSrc.match(/\.lbl-off-pill\s*\{[^}]*\}/);
  assert(m, 'missing .lbl-off-pill rule');
  assert(!m[0].includes('#2563eb'), 'lbl-off-pill should not be blue #2563eb');
  assert(m[0].includes('#fef08a') && m[0].includes('#eab308'), 'lbl-off-pill should use pale-gold gradient');
});

test(25, 'theme-880 3D pressed states, circled badges, and home-880-grid auto-scroll', () => {
  assert(htmlSrc.includes('.theme-880 .kbtn.is-pressed'), 'missing .theme-880 .kbtn.is-pressed');
  assert(htmlSrc.includes('function formatCircledLabel880(label)'), 'missing formatCircledLabel880 helper');
  assert(htmlSrc.includes("focused.closest('.menu-580-grid, .home-880-grid')"), 'missing .home-880-grid scroll-into-view');
});

test(26, 'fx880plus CATALOG includes hyperbolic and eng_sym + 1-9 direct keys in catalog_sub', () => {
  assert(htmlSrc.includes("cats.push(['hyperbolic'"), 'missing hyperbolic category for fx880plus');
  assert(htmlSrc.includes("cats.push(['eng_sym'"), 'missing eng_sym category for fx880plus');
  const subIdx = htmlSrc.lastIndexOf("if (state.overlay === 'catalog_sub')");
  const subBlock = htmlSrc.slice(subIdx, subIdx + 450);
  assert(subBlock.includes('/^[1-9]$/'), 'catalog_sub should support 1-9 direct keys');
});

test(27, 's880 SHIFT aligns MUL->ABS, DIV->%, SQRT->NROOT', () => {
  const s880Idx = htmlSrc.indexOf('const s880 = {');
  const shift880Block = htmlSrc.slice(Math.max(0, s880Idx - 420), s880Idx + 350);
  assert(shift880Block.includes("'NROOT'") && shift880Block.includes("'ABS'"), 's880 should use NROOT and ABS templates');
  assert(shift880Block.includes("DIV:'%'"), 's880 should map SHIFT+DIV to %');
});

test(28, 'README.md documents V4.0.0 and casio-classwiz-v4.0.0', () => {
  assert(readmeSrc.includes('V4.0.0'), 'README.md missing V4.0.0');
  assert(readmeSrc.includes('casio-classwiz-v4.0.0'), 'README.md missing casio-classwiz-v4.0.0');
});

console.log(`Step 6 880BTG/Plus & PWA Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

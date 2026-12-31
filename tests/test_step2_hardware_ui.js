'use strict';

const fs = require('fs');
const path = require('path');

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

// 1-3: Solar panel & authentic markings
test(1, 'theme-580 solar panel is visible (no display:none override)', () => {
  assert(!/\.theme-580\s+\.solar-cell\s*\{\s*display\s*:\s*none/i.test(html), 'solar-cell is still hidden on theme-580');
  assert(html.includes('.theme-580 .solar-cell {'), 'missing .theme-580 .solar-cell styling');
  assert(html.includes('grid-template-columns: repeat(4, 1fr)'), 'solar cell missing 4-segment grid');
});

test(2, 'Authentic hardware markings CASIO, fx-580VN X, CLASSWIZ, NATURAL-V.P.A.M. exist', () => {
  assert(html.includes('CASIO'), 'missing CASIO');
  assert(html.includes('fx-580VN X'), 'missing fx-580VN X');
  assert(html.includes('CLASSWIZ'), 'missing CLASSWIZ');
  assert(html.includes('NATURAL-V.P.A.M.'), 'missing NATURAL-V.P.A.M.');
});

test(3, 'Carbon weave / matte shell texture & recessed LCD bezel depth exist', () => {
  assert(html.includes('repeating-linear-gradient(45deg'), 'missing diagonal carbon weave gradient');
  assert(html.includes('.theme-580 .lcd-bezel::before'), 'missing subtle glass sheen on LCD bezel');
  assert(html.includes('inset 0 4px 10px rgba(0, 0, 0, 0.92)'), 'missing deep recessed LCD bezel shadow');
});

// 4-6: 5 Shell colors & persistence
test(4, 'All 5 shell colors defined in prefs, topbar swatches, settings modal & CSS', () => {
  const colors = ['black', 'white', 'blue', 'green', 'pink'];
  colors.forEach(c => {
    assert(html.includes(`data-shell-color="${c}"`), `missing swatch/button for shell color ${c}`);
    if (c !== 'black') {
      assert(html.includes(`html[data-shell-color="${c}"] .calc-shell.theme-580`), `missing theme-580 CSS for ${c}`);
      assert(html.includes(`html[data-shell-color="${c}"] .calc-shell.theme-880`), `missing theme-880 CSS for ${c}`);
    }
  });
  assert(html.includes("casio_suite_shell_color"), 'missing shellColor persistence key');
  assert(html.includes("setAttribute('data-shell-color'"), 'missing data-shell-color DOM binding');
  assert(html.includes("e.target.closest('button[data-shell-color]')"), 'click delegation must scope to button[data-shell-color] so html[data-shell-color] does not swallow clicks');
  assert(html.includes("querySelectorAll('button[data-shell-color]')"), 'applyDisplayPrefs must scope to button[data-shell-color]');
});

test(5, 'Light shells (white & pink) use high-contrast dark SHIFT/ALPHA/Base-N labels', () => {
  assert(html.includes('html[data-shell-color="white"] .calc-shell.theme-580') && html.includes('--lbl-shift: #b45309'), 'white shell missing dark amber SHIFT label');
  assert(html.includes('--lbl-alpha: #be123c'), 'white shell missing dark crimson ALPHA label');
  assert(html.includes('--lbl-shift: #92400e'), 'pink shell missing high-contrast SHIFT label');
  assert(html.includes('--lbl-alpha: #9f1239'), 'pink shell missing high-contrast ALPHA label');
});

test(6, 'Quick size controls (A− / A+) and all 4 size levels wired to applyDisplayPrefs', () => {
  assert(html.includes('id="btn-size-dec"'), 'missing #btn-size-dec');
  assert(html.includes('id="btn-size-inc"'), 'missing #btn-size-inc');
  ['compact', 'medium', 'large', 'xlarge'].forEach(sz => {
    assert(html.includes(`data-ui-size="${sz}"`), `missing CSS for data-ui-size=${sz}`);
  });
  assert(html.includes("e.target.closest('#btn-size-dec') || e.target.closest('#btn-size-inc')"), 'quick size click handler missing');
});

// 7-8: Tactile 3D press & Web Audio API
test(7, '3D keycap depression (.is-pressed) and flashKeyPress helper wired in handleKey', () => {
  assert(html.includes('.kbtn.is-pressed'), 'missing .kbtn.is-pressed CSS');
  assert(html.includes('function flashKeyPress(rawKey)'), 'missing flashKeyPress helper');
  assert(html.includes('flashKeyPress(rawKey);'), 'handleKey does not call flashKeyPress');
  assert(html.includes('.metal-well'), 'missing recessed circular well for top 4 metallic buttons');
});

test(8, 'Mechanical Web Audio API click with persistence (casio_suite_sound)', () => {
  assert(html.includes('window.AudioContext || window.webkitAudioContext'), 'missing AudioContext');
  assert(html.includes("createBiquadFilter"), 'missing bandpass filter for plastic click');
  assert(html.includes("casio_suite_sound"), 'missing soundOn persistence key');
  assert(html.includes('syncSoundButton()'), 'missing syncSoundButton boot call');
});

// 9-12: Authentic fx-580VN X 50-key layout, SVG icons & SHIFT/ALPHA labels
test(9, 'fx-580VN X function keys use sharp SVG icons', () => {
  ['svg580Int', 'svg580Frac', 'svg580Sqrt', 'svg580Pow', 'svg580Sq', 'svg580Inv', 'svg580LogB'].forEach(name => {
    assert(html.includes(`const ${name} = '<svg`), `missing SVG icon ${name}`);
  });
  assert(html.includes('class="k-exp-580">×10<sup>x</sup>'), 'missing styled ×10^x keycap');
});

test(10, 'OPTN key no longer shows duplicate CONST SHIFT label', () => {
  const optnBlock = html.match(/data-key="CATALOG" title="OPTN">OPTN/);
  assert(optnBlock, 'OPTN button not found');
  const idx = html.indexOf('data-key="CATALOG" title="OPTN">OPTN');
  const snippet = html.slice(Math.max(0, idx - 180), idx);
  assert(!snippet.includes('CONST'), 'OPTN still has duplicate CONST label above it');
});

test(11, 'Authentic fx-580VN X SHIFT/ALPHA labels verified across fn580 and num580', () => {
  const checks = [
    ["['LPAREN', '(', 'Abs', 'x', '']", '( -> Abs / x'],
    ["['RPAREN', ')', ',', 'y', '']", ') -> , / y'],
    ["['FORMAT', 'S⇔D', 'a b/c⇔d/c', 'z', '']", 'S⇔D -> a b/c⇔d/c / z'],
    ["['DEL', 'DEL', 'INS', 'UNDO', 'k-del']", 'DEL -> INS / UNDO'],
    ["['ADD', '+', 'Pol', 'Int', 'k-op']", '+ -> Pol / Int'],
    ["['SUB', '−', 'Rec', 'Intg', 'k-op']", '− -> Rec / Intg'],
    ["['DOT', '.', 'Ran#', 'RanInt', 'k-num']", '. -> Ran# / RanInt'],
    ["['ANS', 'Ans', '%', 'PreAns', 'k-op']", 'Ans -> % / PreAns'],
    ["['MPLUS', 'M+', 'M−', 'M', '']", 'M+ -> M− / M'],
    ["['FRAC', svg580Frac, lbl580Mix, '÷R', '']", 'FRAC -> mixed / ÷R']
  ];
  checks.forEach(([needle, desc]) => {
    assert(html.includes(needle), `missing authentic label mapping: ${desc}`);
  });
});

test(12, 'sw.js cache version stays casio-classwiz-v3.0.0 (unchanged in Step 2)', () => {
  assert(sw.includes("const CACHE_NAME = 'casio-classwiz-v3.0.0';"), 'sw.js cache name unexpectedly changed');
});

console.log(`Step 2 Hardware UI Tests: ${passed}/${passed + failed} PASSED (${failed} failed)`);
if (failed > 0) process.exit(1);

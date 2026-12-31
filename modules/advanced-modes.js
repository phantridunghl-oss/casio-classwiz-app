/* =============================================================================
   MODULE: CasioAdvancedModes (Table MENU 8, Base-N Bitwise/Convert, Complex
   Helpers, Statistics 1-Var Full Summary & 4-Page fx-580VN X SETUP Schema)
   Works in both Browser (globalThis.CasioAdvancedModes) and Node.js
   ============================================================================= */
(function (root) {
  'use strict';

  function defaultFmtNum(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return 'ERR';
    if (Math.abs(n) < 1e-12) return '0';
    return String(Number(n.toPrecision(10))).replace('-', '−');
  }

  /* 1. TABLE MODE (MENU 8) */
  function buildTableRows(fExpr, gExpr, start, end, step, evalFn, formatNumFn = defaultFmtNum) {
    const s = Number(start), e = Number(end), st = Number(step);
    if (!Number.isFinite(s) || !Number.isFinite(e) || !Number.isFinite(st)) {
      throw new Error('Range ERROR');
    }
    if (st <= 0) throw new Error('Step ERROR');
    if (e < s) throw new Error('Range ERROR');
    const count = Math.floor((e - s) / st + 1e-9);
    if (count > 100) throw new Error('Range ERROR (>100)');

    const hasG = Boolean(gExpr && String(gExpr).trim());
    const rows = [];
    for (let k = 0; k <= count; k++) {
      const rawX = s + k * st;
      const x = Math.abs(rawX) < 1e-12 ? 0 : Number(rawX.toPrecision(12));
      let fxRaw = NaN, fx = 'ERR';
      try {
        const v = evalFn(fExpr, x);
        if (typeof v === 'number' && Number.isFinite(v)) {
          fxRaw = Math.abs(v) < 1e-12 ? 0 : v;
          fx = formatNumFn(fxRaw);
        } else {
          fx = 'ERR';
        }
      } catch (_) { fx = 'ERR'; }

      let gxRaw = NaN, gx = '—';
      if (hasG) {
        try {
          const gv = evalFn(gExpr, x);
          if (typeof gv === 'number' && Number.isFinite(gv)) {
            gxRaw = Math.abs(gv) < 1e-12 ? 0 : gv;
            gx = formatNumFn(gxRaw);
          } else {
            gx = 'ERR';
          }
        } catch (_) { gx = 'ERR'; }
      }
      rows.push({ idx: k + 1, xRaw: x, x: formatNumFn(x), fxRaw, fx, gxRaw, gx });
    }
    return { hasG, rows };
  }

  /* 2. BASE-N STRICT CONVERT & BITWISE */
  function computeBaseConvert(raw, radix) {
    const s = String(raw ?? '').trim().replace(/−/g, '-');
    if (!s) return { ok: false, value: NaN, dec: 'ERR', hex: 'ERR', bin: 'ERR', oct: 'ERR' };
    const re = radix === 16 ? /^[+-]?[0-9a-fA-F]+$/ : radix === 2 ? /^[+-]?[01]+$/ : radix === 8 ? /^[+-]?[0-7]+$/ : /^[+-]?[0-9]+$/;
    if (!re.test(s)) return { ok: false, value: NaN, dec: 'ERR', hex: 'ERR', bin: 'ERR', oct: 'ERR' };
    const v = parseInt(s, radix);
    if (!Number.isSafeInteger(v) || v < -2147483648 || v > 4294967295) {
      return { ok: false, value: NaN, dec: 'ERR', hex: 'ERR', bin: 'ERR', oct: 'ERR' };
    }
    const u = v < 0 ? (v >>> 0) : v;
    return {
      ok: true,
      value: v,
      dec: v.toString(10),
      hex: u.toString(16).toUpperCase(),
      bin: u.toString(2),
      oct: u.toString(8)
    };
  }

  function evalBaseBitwise(aRaw, bRaw, radix, op) {
    const pa = computeBaseConvert(aRaw, radix);
    if (!pa.ok) return { ok: false, out: 'ERR' };
    const a = pa.value | 0;
    let res;
    if (op === 'NOT') {
      res = ~a;
    } else {
      const pb = computeBaseConvert(bRaw, radix);
      if (!pb.ok) return { ok: false, out: 'ERR' };
      const b = pb.value | 0;
      if (op === 'AND') res = a & b;
      else if (op === 'OR') res = a | b;
      else if (op === 'XOR') res = a ^ b;
      else if (op === 'ADD') res = (a + b) | 0;
      else if (op === 'SUB') res = (a - b) | 0;
      else if (op === 'MUL') res = Math.imul(a, b);
      else if (op === 'DIV') { if (b === 0) return { ok: false, out: 'Math ERROR' }; res = Math.trunc(a / b) | 0; }
      else return { ok: false, out: 'ERR' };
    }
    const u = res < 0 ? (res >>> 0) : res;
    const out = radix === 10 ? res.toString(10) : u.toString(radix).toUpperCase();
    return {
      ok: true,
      value: res,
      out,
      dec: res.toString(10),
      hex: u.toString(16).toUpperCase(),
      bin: u.toString(2),
      oct: u.toString(8)
    };
  }

  /* 3. COMPLEX HELPERS */
  function computeComplexParts(re, im, angleUnit = 'DEG') {
    const r = Number(re), i = Number(im);
    const abs = Math.hypot(r, i);
    const rad = Math.atan2(i, r);
    const arg = angleUnit === 'DEG' ? rad * 180 / Math.PI : angleUnit === 'GRA' ? rad * 200 / Math.PI : rad;
    return { re: r, im: i, abs, arg, conjRe: r, conjIm: -i };
  }

  /* 4. STATISTICS 1-VAR FULL (CASIO EXCLUSIVE MEDIAN QUARTILES) */
  function medianOf(sorted) {
    const m = sorted.length;
    if (!m) return NaN;
    return m % 2 === 1 ? sorted[(m - 1) / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2;
  }

  function computeStat1VarFull(xs) {
    const arr = (xs || []).map(Number).filter(Number.isFinite);
    const n = arr.length;
    if (!n) return null;
    const sorted = arr.slice().sort((a, b) => a - b);
    const sum = arr.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const sumSq = arr.reduce((a, b) => a + b * b, 0);
    const varPop = arr.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    const varSamp = n > 1 ? arr.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : NaN;
    const med = medianOf(sorted);
    const mid = Math.floor(n / 2);
    const lower = sorted.slice(0, mid);
    const upper = n % 2 === 0 ? sorted.slice(mid) : sorted.slice(mid + 1);
    const q1 = lower.length ? medianOf(lower) : sorted[0];
    const q3 = upper.length ? medianOf(upper) : sorted[n - 1];
    return {
      n, sum, mean, sumSq,
      varPop, sigma: Math.sqrt(varPop),
      varSamp, sx: Number.isFinite(varSamp) ? Math.sqrt(varSamp) : NaN,
      min: sorted[0], q1, med, q3, max: sorted[n - 1]
    };
  }

  /* 5. AUTHENTIC 4-PAGE FX-580VN X SETUP SCHEMA */
  const SETUP_PAGES_580 = [
    [
      { act: 'set_nav:settings_io', vi: 'Nhập/Xuất', en: 'Input/Output' },
      { act: 'set_nav:settings_ang', vi: 'Đơn vị góc', en: 'Angle Unit' },
      { act: 'set_nav:settings_fmt', vi: 'Định dạng số', en: 'Number Format' },
      { act: 'set_nav:settings_eng', vi: 'Ký hiệu kỹ thuật', en: 'Engineer Symbol' }
    ],
    [
      { act: 'set_nav:settings_frac', vi: 'Kết quả phân số', en: 'Fraction Result' },
      { act: 'set_nav:settings_cmplx', vi: 'Số phức', en: 'Complex' },
      { act: 'set_nav:settings_stat', vi: 'Thống kê', en: 'Statistics' },
      { act: 'set_nav:settings_eq', vi: 'PT / Hệ PT', en: 'Equation/Func' }
    ],
    [
      { act: 'set_nav:settings_tbl', vi: 'Bảng giá trị', en: 'Table' },
      { act: 'set_nav:settings_rec', vi: 'Số thập phân TH', en: 'Recurring Dec' },
      { act: 'set_nav:settings_dec', vi: 'Dấu thập phân', en: 'Decimal Mark' },
      { act: 'set_nav:settings_sep', vi: 'Dấu cách 3 chữ số', en: 'Digit Separator' }
    ],
    [
      { act: 'set_nav:settings_lang', vi: 'Ngôn ngữ', en: 'Language' },
      { act: 'set_nav:settings_contrast', vi: 'Sáng/tối Mhình', en: 'Contrast' },
      { act: 'set_nav:settings_reset', vi: 'Cài đặt lại', en: 'Reset' }
    ]
  ];

  const SETUP_PAGE_COUNT = SETUP_PAGES_580.length;

  function getSetupPage(pageIdx, lang = 'vi') {
    const p = ((pageIdx % SETUP_PAGE_COUNT) + SETUP_PAGE_COUNT) % SETUP_PAGE_COUNT;
    const raw = SETUP_PAGES_580[p];
    return {
      page: p,
      totalPages: SETUP_PAGE_COUNT,
      items: raw.map((it, i) => [it.act, `${i + 1}: ${lang === 'en' ? it.en : it.vi}`, ''])
    };
  }

  const CasioAdvancedModes = {
    buildTableRows,
    computeBaseConvert,
    evalBaseBitwise,
    computeComplexParts,
    computeStat1VarFull,
    SETUP_PAGES_580,
    SETUP_PAGE_COUNT,
    getSetupPage
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioAdvancedModes;
  if (root) root.CasioAdvancedModes = CasioAdvancedModes;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

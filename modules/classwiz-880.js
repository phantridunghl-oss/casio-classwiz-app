(function (root) {
  'use strict';

  function formatDMS(val) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    const neg = val < 0;
    const abs = Math.abs(val);
    let totalSec = Math.round(abs * 3600 * 100) / 100;
    let deg = Math.floor(totalSec / 3600);
    let rem = totalSec - deg * 3600;
    let min = Math.floor(rem / 60);
    let sec = Math.round((rem - min * 60) * 100) / 100;
    if (sec >= 60) { sec -= 60; min += 1; }
    if (min >= 60) { min -= 60; deg += 1; }
    const secStr = sec.toFixed(2).replace(/\.?0+$/, '');
    const sgn = neg && (deg > 0 || min > 0 || sec > 0) ? '−' : '';
    return `${sgn}${deg}°${min}′${secStr}″`;
  }

  function formatEng(val, fmtNumFn) {
    if (typeof val !== 'number' || !Number.isFinite(val) || val === 0) return null;
    const fmt = typeof fmtNumFn === 'function' ? fmtNumFn : String;
    const exp = Math.floor(Math.log10(Math.abs(val)) / 3) * 3;
    const rawM = val / Math.pow(10, exp);
    const m = Number(rawM.toPrecision(10));
    const mStr = fmt(m);
    const expStr = String(exp).replace(/-/g, '−');
    return `${mStr}×10^${expStr}`.replace(/-/g, '−');
  }

  function shortPreview(str) {
    const s = String(str ?? '').trim();
    if (!s || s.length > 14) return '';
    return s;
  }

  function buildFormatMenu880(opts) {
    const {
      rawVal = null,
      cycles = [],
      lang = 'vi',
      isPlus = false,
      factorPrimeFn = null,
      fmtNumFn = null
    } = opts || {};
    const vi = lang !== 'en';
    const fmt = typeof fmtNumFn === 'function' ? fmtNumFn : (v) => String(v);
    const list = [];
    const seen = new Set();

    const add = (item) => {
      if (!item || seen.has(item.id)) return;
      seen.add(item.id);
      list.push(item);
    };

    const hasFinite = typeof rawVal === 'number' && Number.isFinite(rawVal);
    const stdCycle = Array.isArray(cycles) && cycles.length > 0 ? cycles[0] : null;
    const decCycle = Array.isArray(cycles) ? cycles.find(c => c && c.label === 'Dec') : null;
    const mixCycle = Array.isArray(cycles) ? cycles.find(c => c && c.label === 'a b/c') : null;
    const recCycle = Array.isArray(cycles) ? cycles.find(c => c && c.label === '0.(a)') : null;
    const impCycle = Array.isArray(cycles)
      ? cycles.find(c => c && (c.label === 'd/c' || c.label === 'a/b' || (c.label === 'Std' && String(c.text || '').includes('/'))))
      : null;

    if (stdCycle) {
      add({
        id: 'std',
        label: vi ? 'Chuẩn' : 'Standard',
        preview: shortPreview(stdCycle.text),
        text: stdCycle.text,
        html: stdCycle.html || null,
        exact: Boolean(stdCycle.exact),
        hint: stdCycle.exact ? 'EXACT' : ''
      });
    } else if (hasFinite) {
      const t = fmt(rawVal);
      add({
        id: 'std',
        label: vi ? 'Chuẩn' : 'Standard',
        preview: shortPreview(t),
        text: t,
        html: null,
        exact: false,
        hint: ''
      });
    }

    if (decCycle) {
      add({
        id: 'dec',
        label: vi ? 'Thập phân' : 'Decimal',
        preview: shortPreview(decCycle.text),
        text: decCycle.text,
        html: decCycle.html || null,
        exact: false,
        hint: ''
      });
    } else if (hasFinite) {
      const t = fmt(rawVal);
      add({
        id: 'dec',
        label: vi ? 'Thập phân' : 'Decimal',
        preview: shortPreview(t),
        text: t,
        html: null,
        exact: false,
        hint: ''
      });
    }

    if (impCycle && (!stdCycle || impCycle.text !== stdCycle.text || mixCycle)) {
      add({
        id: 'imp',
        label: vi ? 'Phân số' : 'Improper Frac',
        preview: shortPreview(impCycle.text),
        text: impCycle.text,
        html: impCycle.html || null,
        exact: Boolean(impCycle.exact !== false),
        hint: 'EXACT'
      });
    }

    if (mixCycle) {
      add({
        id: 'mix',
        label: vi ? 'Hỗn số' : 'Mixed Frac',
        preview: shortPreview(mixCycle.text),
        text: mixCycle.text,
        html: mixCycle.html || null,
        exact: Boolean(mixCycle.exact !== false),
        hint: 'EXACT'
      });
    }

    if (hasFinite && Number.isSafeInteger(rawVal) && Math.abs(rawVal) >= 2 && typeof factorPrimeFn === 'function') {
      const fRes = factorPrimeFn(rawVal);
      const fStr = typeof fRes === 'string' ? fRes : (fRes && fRes.ok && fRes.text ? fRes.text : null);
      const fHtml = (fRes && typeof fRes === 'object' && fRes.html) ? fRes.html : null;
      if (fStr) {
        add({
          id: 'fact',
          label: vi ? 'Thừa số nguyên tố' : 'Prime Factor',
          preview: shortPreview(fStr),
          text: fStr,
          html: fHtml,
          exact: true,
          hint: 'FACT'
        });
      }
    }

    if (hasFinite) {
      const dmsStr = formatDMS(rawVal);
      if (dmsStr) {
        add({
          id: 'dms',
          label: vi ? 'Độ/Phút/Giây' : 'Sexagesimal',
          preview: shortPreview(dmsStr),
          text: dmsStr,
          html: null,
          exact: false,
          hint: '°′″'
        });
      }
    }

    if (hasFinite && rawVal !== 0) {
      const engStr = formatEng(rawVal, fmt);
      if (engStr) {
        add({
          id: 'eng',
          label: vi ? 'Ký hiệu kỹ thuật' : 'ENG Notation',
          preview: shortPreview(engStr),
          text: engStr,
          html: null,
          exact: false,
          hint: 'ENG'
        });
      }
    }

    if (recCycle) {
      add({
        id: 'rec',
        label: vi ? 'Số thập phân TH' : 'Recurring Dec',
        preview: shortPreview(recCycle.text),
        text: recCycle.text,
        html: recCycle.html || null,
        exact: false,
        hint: ''
      });
    }

    return list;
  }

  function buildToolsMenu880(opts) {
    const {
      app = 'calc',
      model = 'fx880',
      lang = 'vi',
      labels = {}
    } = opts || {};
    const vi = lang !== 'en';
    const rawItems = [];

    if (model === 'fx880') {
      if (app === 'cmplx') {
        rawItems.push(['cmplx_toggle', 'a+bi ⇔ r∠θ']);
      }
      rawItems.push(['calc_open', vi ? 'Tính giá trị (CALC)' : 'Calculate (CALC)']);
      rawItems.push(['undo_calc', vi ? 'Hoàn tác (Undo)' : 'Undo']);
      rawItems.push(['ins:=', '= (Equation)']);
      rawItems.push(['open_conv', labels.conv || (vi ? 'Đổi đơn vị' : 'Unit Conversions')]);
      rawItems.push(['open_const', labels.consts || (vi ? 'Hằng số khoa học' : 'Sci Constants')]);
      rawItems.push(['open_cat', labels.catalog || 'CATALOG']);
    } else {
      rawItems.push(['solve_open', vi ? 'Giải PT (SOLVE)' : 'Equation Solver (SOLVE)']);
      rawItems.push(['calc_open', vi ? 'Tính giá trị (CALC)' : 'Calculate (CALC)']);
      rawItems.push(['ins:=', '= (Equation)']);
      rawItems.push(['run_fact', vi ? 'Thừa số NT (FACT)' : 'Prime Factor (FACT)']);
      rawItems.push(['cmplx_toggle', 'a+bi ⇔ r∠θ']);
      rawItems.push(['app:matrix', labels.matrix || (vi ? 'Ma trận' : 'Matrix')]);
      rawItems.push(['app:vector', labels.vector || (vi ? 'Vectơ' : 'Vector')]);
      rawItems.push(['open_conv', labels.conv || (vi ? 'Đổi đơn vị' : 'Unit Conversions')]);
      rawItems.push(['open_const', labels.consts || (vi ? 'Hằng số khoa học' : 'Sci Constants')]);
      rawItems.push(['open_cat', labels.catalog || 'CATALOG']);
    }

    return rawItems.map(([act, lbl], idx) => {
      const keyNum = idx < 9 ? idx + 1 : 0;
      return [act, `${keyNum}: ${lbl}`];
    });
  }

  const Casio880UI = {
    formatDMS,
    formatEng,
    buildFormatMenu880,
    buildToolsMenu880
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Casio880UI;
  if (root) root.Casio880UI = Casio880UI;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

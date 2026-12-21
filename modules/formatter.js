/* =============================================================================
   MODULE: CasioFormatter (Exact-First Display Cycles, MathO/LineO, No False Frac)
   ============================================================================= */
(function (root) {
  'use strict';

  function getExact() {
    if (root && root.CasioExactEngine) return root.CasioExactEngine;
    return null;
  }

  function formatNumberClean(n, fmt = 'NORM') {
    if (typeof n !== 'number' || !Number.isFinite(n)) return 'Math ERROR';
    if (Math.abs(n) < 1e-13) n = 0;
    const rd = (typeof globalThis !== 'undefined' && typeof globalThis.__casioRoundDigits === 'number') ? globalThis.__casioRoundDigits : null;
    if (rd !== null && fmt !== 'SCI' && Math.abs(n) < 1e12) {
      const f = Math.pow(10, rd);
      const r = (n < 0 ? -1 : 1) * Math.round(Math.abs(n) * f + 1e-12) / f;
      const clean = Math.abs(r) < 1e-13 ? 0 : r;
      const s = Number(clean.toFixed(rd)).toString();
      return s.replace('-', '−');
    }
    if (fmt === 'FIX2') return n.toFixed(2);
    if (fmt === 'SCI') return n.toExponential(6).replace('e+', '×10^').replace('e', '×10^');
    if (Math.abs(n) > 0 && (Math.abs(n) >= 1e10 || Math.abs(n) < 1e-4)) {
      return n.toExponential(7).replace(/\.?0+e/, 'e').replace('e+', '×10^').replace('e', '×10^');
    }
    const s = parseFloat(n.toPrecision(10)).toString();
    return s.replace('-', '−');
  }

  function toRecurringDecBig(n, d) {
    const sign = n < 0n ? '−' : '';
    let an = n < 0n ? -n : n;
    const intP = an / d;
    let rem = an % d;
    if (rem === 0n) return null;
    const seen = new Map();
    const digits = [];
    while (rem !== 0n && !seen.has(rem) && digits.length < 24) {
      seen.set(rem, digits.length);
      rem *= 10n;
      digits.push(String(rem / d));
      rem %= d;
    }
    if (rem === 0n || !seen.has(rem)) return null;
    const st = seen.get(rem);
    return `${sign}${intP}.${digits.slice(0, st).join('')}(${digits.slice(st).join('')})`;
  }

  // Build format cycles from exact ExactVal (exactOrigin === true)
  function buildExactCycles(exactVal, numFmt = 'NORM', ioMode = 'math_math') {
    const E = getExact();
    if (!E || !exactVal || !(exactVal instanceof E.ExactVal)) return null;
    const numVal = exactVal.toNumber();
    const decStr = formatNumberClean(numVal, numFmt);
    const isLineOut = ioMode === 'line_line' || ioMode === 'math_line';

    // CRITICAL RULE: If the value came from a user-typed decimal (exactOrigin === false),
    // do NOT force it into a fraction unless the user explicitly cycles FORMAT!
    if (!exactVal.exactOrigin) {
      return [{ label: 'Dec', text: decStr, html: null, exact: false }];
    }

    const out = [];
    const disp = exactVal.toDisplay();
    if (exactVal.isPureRational()) {
      const f = exactVal.getRational();
      if (f.isInt()) {
        // Pure integer (including BigInt!)
        const txt = f.toText();
        out.push({ label: 'Chính xác', text: txt, html: null, exact: true });
        if (txt !== decStr) out.push({ label: 'Dec', text: decStr, html: null, exact: false });
        return out;
      }
      // Exact fraction
      out.push({ label: 'a/b', text: disp.text, html: isLineOut ? null : disp.html, exact: true });
      out.push({ label: 'Dec', text: decStr, html: null, exact: false });
      const an = f.n < 0n ? -f.n : f.n;
      if (an > f.d) {
        const sgn = f.n < 0n ? '−' : '';
        const w = an / f.d, r = an % f.d;
        out.push({
          label: 'a b/c',
          text: `${sgn}${w} ${r}/${f.d}`,
          html: isLineOut ? null : `${sgn}${w}<span class="mp-frac"><span class="mp-num">${r}</span><span class="mp-den">${f.d}</span></span>`,
          exact: true
        });
      }
      const rec = toRecurringDecBig(f.n, f.d);
      if (rec) out.push({ label: '0.(a)', text: rec, html: null, exact: true });
      return out;
    }

    // Exact radical or pi expression (e.g. 2√3, 5√2, √3/2, 2π/3)
    out.push({ label: exactVal.piCoeff ? 'π' : '√', text: disp.text, html: isLineOut ? null : disp.html, exact: true });
    out.push({ label: 'Dec', text: decStr, html: null, exact: false });
    return out;
  }

  const CasioFormatter = {
    formatNumberClean,
    toRecurringDecBig,
    buildExactCycles
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioFormatter;
  if (root) root.CasioFormatter = CasioFormatter;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

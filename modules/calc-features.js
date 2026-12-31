/* =============================================================================
   MODULE: CasioCalcFeatures (CALC Var Prompt, Newton SOLVE + L-R, FACT,
   Div-Remainder ÷R, GCD/LCM & RECALL 2x5 Variable Table Metadata)
   Works in both Browser (globalThis.CasioCalcFeatures) and Node.js
   ============================================================================= */
(function (root) {
  'use strict';

  const RECALL_VARS_580 = ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'x', 'y', 'z'];
  const ALLOWED_CALC_VARS = new Set(RECALL_VARS_580);

  function maskDummyXCalls(expr) {
    let s = String(expr || '');
    const dummyFns = ['int', 'sum', 'prod'];
    for (const fn of dummyFns) {
      const re = new RegExp(`\\b${fn}\\(`, 'g');
      let m;
      while ((m = re.exec(s)) !== null) {
        const openIdx = m.index + fn.length;
        let d = 0, closeIdx = -1;
        for (let i = openIdx; i < s.length; i++) {
          if (s[i] === '(') d++;
          else if (s[i] === ')') { d--; if (d === 0) { closeIdx = i; break; } }
        }
        if (closeIdx === -1) break;
        // Find first top-level comma separating dummy body from bounds
        let depth = 0, firstComma = -1;
        for (let i = openIdx + 1; i < closeIdx; i++) {
          if (s[i] === '(') depth++;
          else if (s[i] === ')') depth = Math.max(0, depth - 1);
          else if (s[i] === ',' && depth === 0) { firstComma = i; break; }
        }
        if (firstComma !== -1) {
          const maskedBody = s.slice(openIdx + 1, firstComma).replace(/\bx\b/g, '_');
          s = s.slice(0, openIdx + 1) + maskedBody + s.slice(firstComma);
        }
      }
    }
    return s;
  }

  function extractCalcVars(rawExpr) {
    let s = maskDummyXCalls(rawExpr);
    // Remove ÷R operator so 'R' isn't mistaken for a variable
    s = s.replace(/÷R/g, ' ');
    const found = [];
    const seen = new Set();
    const wordRe = /[A-Za-z_][A-Za-z0-9_]*/g;
    const IGNORED = new Set([
      'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
      'asinh', 'acosh', 'atanh', 'sqrt', 'cbrt', 'nroot', 'logb', 'log', 'ln',
      'abs', 'arg', 'conj', 'gcd', 'lcm', 'pol', 'rec', 'int', 'ddx', 'sum',
      'prod', 'exp', 'round', 'ran', 'ranint', 'intp', 'intg', 'atwt',
      'ans', 'preans', 'pi', 'deg', 'mixed', 'lim'
    ]);

    let m;
    while ((m = wordRe.exec(s)) !== null) {
      const w = m[0];
      const low = w.toLowerCase();
      if (IGNORED.has(low)) continue;
      if (w === 'P' || w === 'C') {
        // Distinguish combinatorics 12C3 / 12P3 from variable C
        const prev = m.index > 0 ? s[m.index - 1] : '';
        const next = m.index + 1 < s.length ? s[m.index + 1] : '';
        if (/[0-9)]/.test(prev) && /[0-9(]/.test(next)) continue;
      }
      if (ALLOWED_CALC_VARS.has(w)) {
        if (!seen.has(w)) { seen.add(w); found.push(w); }
      } else if (w.length > 1 && /^[A-FMxyz]+$/.test(w)) {
        for (const ch of w) {
          if (ALLOWED_CALC_VARS.has(ch) && !seen.has(ch)) {
            seen.add(ch);
            found.push(ch);
          }
        }
      }
    }
    return found;
  }

  function solveNewton(eqStr, evalFn, initGuess = 0, targetVar = 'x') {
    const raw = String(eqStr || '').trim();
    if (!raw) return { ok: false, error: "Can't Solve" };
    const eqParts = raw.split('=');
    if (eqParts.length > 2) return { ok: false, error: 'Syntax ERROR' };
    const lhs = eqParts[0].trim();
    const rhs = eqParts.length === 2 ? eqParts[1].trim() : '0';
    if (!lhs || !rhs) return { ok: false, error: 'Syntax ERROR' };

    const safeEval = (expr, xVal) => {
      const v = evalFn(expr, xVal);
      return (typeof v === 'number' && Number.isFinite(v)) ? v : NaN;
    };
    const f = (xVal) => safeEval(lhs, xVal) - safeEval(rhs, xVal);

    const finalize = (root) => {
      if (!Number.isFinite(root)) return null;
      const fRoot = f(root);
      if (!Number.isFinite(fRoot)) return null;
      const scale = Math.max(1, Math.abs(safeEval(lhs, root)), Math.abs(safeEval(rhs, root)));
      if (Math.abs(fRoot) > 1e-6 * scale) return null;

      let cleanRoot = Math.abs(root) < 1e-12 ? 0 : root;
      const rounded = Math.round(cleanRoot);
      if (Math.abs(cleanRoot - rounded) < 1e-9) {
        const fInt = f(rounded);
        if (Number.isFinite(fInt) && Math.abs(fInt) < 1e-9 * scale) cleanRoot = rounded;
      }

      const leftVal = safeEval(lhs, cleanRoot);
      const rightVal = safeEval(rhs, cleanRoot);
      let residual = leftVal - rightVal;
      if (Math.abs(residual) < 1e-11 * scale) residual = 0;
      return { ok: true, root: cleanRoot, residual, leftVal, rightVal, targetVar };
    };

    const startGuess = Number.isFinite(initGuess) ? initGuess : 0;
    const seeds = [startGuess];
    for (const alt of [startGuess + 0.5, startGuess - 0.5, 0, 1, -1, 2, -2, 5, -5, 10, -10, 0.25, -0.25, 30, -30]) {
      if (!seeds.some(s => Math.abs(s - alt) < 1e-9)) seeds.push(alt);
    }

    for (const s0 of seeds) {
      let x = s0;
      for (let it = 0; it < 100; it++) {
        const fx = f(x);
        if (!Number.isFinite(fx)) break;
        if (Math.abs(fx) < 1e-12) {
          const out = finalize(x);
          if (out) return out;
          break;
        }
        const h = 1e-6 * Math.max(1, Math.abs(x));
        const fp = f(x + h), fm = f(x - h);
        const df = (fp - fm) / (2 * h);
        if (!Number.isFinite(df) || Math.abs(df) < 1e-13) break;
        let step = fx / df;
        if (!Number.isFinite(step)) break;
        // Backtracking damping to stay stable near steep/curved regions
        let alpha = 1;
        let nextX = x - alpha * step;
        let nextF = f(nextX);
        while ((!Number.isFinite(nextF) || Math.abs(nextF) > Math.abs(fx) * 1.5) && alpha > 0.0625) {
          alpha *= 0.5;
          nextX = x - alpha * step;
          nextF = f(nextX);
        }
        x = nextX;
        if (Math.abs(step * alpha) < 1e-12 * Math.max(1, Math.abs(x))) {
          const out = finalize(x);
          if (out) return out;
          break;
        }
      }
      // Secant retry near seed
      let x0 = s0, x1 = s0 + 0.1;
      let f0 = f(x0), f1 = f(x1);
      for (let it = 0; it < 80; it++) {
        if (!Number.isFinite(f0) || !Number.isFinite(f1)) break;
        if (Math.abs(f1) < 1e-12) {
          const out = finalize(x1);
          if (out) return out;
          break;
        }
        const denom = f1 - f0;
        if (Math.abs(denom) < 1e-14) break;
        const x2 = x1 - f1 * (x1 - x0) / denom;
        if (!Number.isFinite(x2) || Math.abs(x2) > 1e12) break;
        x0 = x1; f0 = f1; x1 = x2; f1 = f(x1);
      }
    }

    return { ok: false, error: "Can't Solve" };
  }

  function factorPrime(val) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return { ok: false };
    if (Math.abs(val - Math.round(val)) > 1e-9 || Math.abs(val) > 1e12) return { ok: false };
    const n0 = Math.round(val);
    if (Math.abs(n0) < 2) {
      const txt = String(n0).replace('-', '−');
      return { ok: true, factors: [], text: txt, html: null, isPrime: false };
    }
    const neg = n0 < 0;
    let n = Math.abs(n0);
    const factors = [];
    for (let d = 2; d * d <= n; d += (d === 2 ? 1 : 2)) {
      let exp = 0;
      while (n % d === 0) { n /= d; exp++; }
      if (exp > 0) factors.push({ p: d, exp });
    }
    if (n > 1) factors.push({ p: n, exp: 1 });

    const supMap = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    const toSup = (k) => String(k).split('').map(c => supMap[+c]).join('');
    const sign = neg ? '−' : '';
    const text = sign + factors.map(f => f.exp === 1 ? `${f.p}` : `${f.p}${toSup(f.exp)}`).join('×');
    const html = sign + factors.map(f => f.exp === 1 ? `${f.p}` : `${f.p}<sup class="mp-sup">${f.exp}</sup>`).join('×');
    const isPrime = factors.length === 1 && factors[0].exp === 1;
    return { ok: true, factors, text, html, isPrime };
  }

  function computeDivRem(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
      throw new Error('Math ERROR');
    }
    if (Math.abs(a - Math.round(a)) > 1e-9 || Math.abs(b - Math.round(b)) > 1e-9) {
      throw new Error('Math ERROR');
    }
    const ai = Math.round(a);
    const bi = Math.round(b);
    if (bi === 0) throw new Error('Math ERROR: Chia cho 0');
    const quotient = Math.trunc(ai / bi);
    const remainder = ai - quotient * bi;
    return { quotient, remainder, text: `${quotient}, R=${remainder}`, primary: quotient };
  }

  function gcdBig(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a;
  }

  function computeGcd(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
      throw new Error('Math ERROR');
    }
    if (Math.abs(a - Math.round(a)) > 1e-9 || Math.abs(b - Math.round(b)) > 1e-9) {
      throw new Error('Math ERROR');
    }
    const g = gcdBig(BigInt(Math.round(a)), BigInt(Math.round(b)));
    return Number(g);
  }

  function computeLcm(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
      throw new Error('Math ERROR');
    }
    if (Math.abs(a - Math.round(a)) > 1e-9 || Math.abs(b - Math.round(b)) > 1e-9) {
      throw new Error('Math ERROR');
    }
    const ab = BigInt(Math.round(a)) < 0n ? -BigInt(Math.round(a)) : BigInt(Math.round(a));
    const bb = BigInt(Math.round(b)) < 0n ? -BigInt(Math.round(b)) : BigInt(Math.round(b));
    if (ab === 0n || bb === 0n) return 0;
    const l = (ab / gcdBig(ab, bb)) * bb;
    return Number(l);
  }

  const CasioCalcFeatures = {
    RECALL_VARS_580,
    extractCalcVars,
    solveNewton,
    factorPrime,
    computeDivRem,
    computeGcd,
    computeLcm
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioCalcFeatures;
  if (root) root.CasioCalcFeatures = CasioCalcFeatures;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

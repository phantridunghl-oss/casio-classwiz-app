/* =============================================================================
   MODULE: CasioSolvers (Equations deg 1-5, Systems 2-6, Inequalities deg 1-4,
   Calculus Limit/Int/Diff, Matrix up to 7x7 + Ax=b, Vector, Stats 999 rows,
   Distributions incl. InvBinom/InvPois, Chemical Molar Mass Parser)
   ============================================================================= */
(function (root) {
  'use strict';

  function getExact() {
    if (root && root.CasioExactEngine) return root.CasioExactEngine;
    
    return null;
  }

  function cleanZero(x, eps = 1e-10) { return Math.abs(x) < eps ? 0 : x; }

  /* 1. LINEAR SYSTEM SOLVER (2..6 UNKNOWNS, EXACT RATIONAL + PIVOT FALLBACK) */
  function solveLinearSystem(augRows, n) {
    // augRows: array of n rows, each of length n+1 (numbers or strings)
    const E = getExact();
    const numRows = augRows.map(r => r.map(v => Number(v)));
    if (numRows.some(r => r.length !== n + 1 || r.some(x => !Number.isFinite(x)))) {
      return { status: 'error', message: 'Dữ liệu hệ số không hợp lệ' };
    }

    // Try exact BigInt ExactFrac Gaussian elimination first when all entries parse cleanly
    let exactOk = Boolean(E);
    let M = null;
    if (exactOk) {
      try {
        M = augRows.map(r => r.map(v => {
          const f = E.ExactFrac.fromString(String(v).trim());
          if (!f) throw new Error('non-exact');
          return f;
        }));
      } catch (_) { exactOk = false; }
    }

    if (exactOk && M) {
      const zero = new E.ExactFrac(0n, 1n);
      let row = 0;
      for (let col = 0; col < n && row < n; col++) {
        let piv = -1;
        for (let r = row; r < n; r++) {
          if (!M[r][col].isZero()) { piv = r; break; }
        }
        if (piv === -1) continue;
        if (piv !== row) { const tmp = M[row]; M[row] = M[piv]; M[piv] = tmp; }
        const pivVal = M[row][col];
        for (let c = col; c <= n; c++) M[row][c] = M[row][c].div(pivVal);
        for (let r = 0; r < n; r++) {
          if (r !== row && !M[r][col].isZero()) {
            const fac = M[r][col];
            for (let c = col; c <= n; c++) M[r][c] = M[r][c].sub(fac.mul(M[row][c]));
          }
        }
        row++;
      }
      // Check inconsistency / rank
      let rank = 0;
      for (let r = 0; r < n; r++) {
        let allZero = true;
        for (let c = 0; c < n; c++) if (!M[r][c].isZero()) { allZero = false; break; }
        if (allZero) {
          if (!M[r][n].isZero()) return { status: 'no_solution', message: 'Vô nghiệm (No Solution)' };
        } else rank++;
      }
      if (rank < n) return { status: 'infinite', message: 'Vô số nghiệm (Infinite Solutions)' };
      const exactSol = M.map(r => r[n]);
      return {
        status: 'unique',
        isExact: true,
        exact: exactSol,
        values: exactSol.map(f => f.toNumber()),
        labels: exactSol.map(f => f.toText())
      };
    }

    // Floating-point Gaussian elimination with partial pivoting
    const A = numRows.map(r => r.slice());
    let row = 0;
    for (let col = 0; col < n && row < n; col++) {
      let piv = row;
      for (let r = row + 1; r < n; r++) {
        if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      }
      if (Math.abs(A[piv][col]) < 1e-12) continue;
      if (piv !== row) { const tmp = A[row]; A[row] = A[piv]; A[piv] = tmp; }
      const pv = A[row][col];
      for (let c = col; c <= n; c++) A[row][c] /= pv;
      for (let r = 0; r < n; r++) {
        if (r !== row && Math.abs(A[r][col]) > 1e-15) {
          const fac = A[r][col];
          for (let c = col; c <= n; c++) A[r][c] -= fac * A[row][c];
        }
      }
      row++;
    }
    let rank = 0;
    for (let r = 0; r < n; r++) {
      let allZero = true;
      for (let c = 0; c < n; c++) if (Math.abs(A[r][c]) > 1e-10) { allZero = false; break; }
      if (allZero) {
        if (Math.abs(A[r][n]) > 1e-9) return { status: 'no_solution', message: 'Vô nghiệm (No Solution)' };
      } else rank++;
    }
    if (rank < n) return { status: 'infinite', message: 'Vô số nghiệm (Infinite Solutions)' };
    const vals = A.map(r => cleanZero(r[n]));
    return { status: 'unique', isExact: false, values: vals, labels: vals.map(v => String(Number(v.toPrecision(10)))) };
  }

  /* 2. POLYNOMIAL SOLVER DEGREE 1..5 (DURAND-KERNER + EXACT QUADRATIC/LINEAR) */
  function solvePolynomial(rawCoeffs) {
    // rawCoeffs: [a_n, a_{n-1}, ..., a_0]
    let c = rawCoeffs.map(Number);
    if (c.some(x => !Number.isFinite(x))) return { status: 'error', message: 'Hệ số không hợp lệ' };
    while (c.length > 1 && Math.abs(c[0]) < 1e-14) c.shift();
    const deg = c.length - 1;
    if (deg === 0) {
      return Math.abs(c[0]) < 1e-12
        ? { status: 'infinite', message: 'Vô số nghiệm (∀x ∈ ℝ)', roots: [] }
        : { status: 'no_solution', message: 'Vô nghiệm (No Solution)', roots: [] };
    }
    if (deg === 1) {
      const x = cleanZero(-c[1] / c[0]);
      return { status: 'ok', deg: 1, roots: [{ re: x, im: 0 }] };
    }
    if (deg === 2) {
      const [a, b, d] = c;
      const disc = b * b - 4 * a * d;
      const roots = [];
      if (disc > 1e-12) {
        const s = Math.sqrt(disc);
        roots.push({ re: cleanZero((-b + s) / (2 * a)), im: 0 });
        roots.push({ re: cleanZero((-b - s) / (2 * a)), im: 0 });
      } else if (Math.abs(disc) <= 1e-12) {
        const r = cleanZero(-b / (2 * a));
        roots.push({ re: r, im: 0 });
      } else {
        const re = cleanZero(-b / (2 * a));
        const im = cleanZero(Math.sqrt(-disc) / Math.abs(2 * a));
        roots.push({ re, im }, { re, im: -im });
      }
      return { status: 'ok', deg: 2, roots, vertex: { x: cleanZero(-b / (2 * a)), y: cleanZero(d - b * b / (4 * a)) } };
    }

    // Normalize monic polynomial p(z) = z^n + a_{n-1} z^{n-1} + ... + a_0
    const lead = c[0];
    const p = c.map(v => v / lead);

    // Complex helpers
    const cAdd = (u, v) => ({ re: u.re + v.re, im: u.im + v.im });
    const cSub = (u, v) => ({ re: u.re - v.re, im: u.im - v.im });
    const cMul = (u, v) => ({ re: u.re * v.re - u.im * v.im, im: u.re * v.im + u.im * v.re });
    const cDiv = (u, v) => {
      const den = v.re * v.re + v.im * v.im || 1e-30;
      return { re: (u.re * v.re + u.im * v.im) / den, im: (u.im * v.re - u.re * v.im) / den };
    };
    const evalP = (z) => {
      let acc = { re: p[0], im: 0 };
      for (let i = 1; i < p.length; i++) acc = cAdd(cMul(acc, z), { re: p[i], im: 0 });
      return acc;
    };

    // Cauchy radius bound for initial guesses
    const radius = 1 + Math.max(...p.slice(1).map(Math.abs));
    const roots = [];
    for (let k = 0; k < deg; k++) {
      const ang = (2 * Math.PI * k) / deg + 0.137;
      roots.push({ re: radius * Math.cos(ang), im: radius * Math.sin(ang) });
    }

    // Durand-Kerner iterations (300 max, high precision)
    for (let iter = 0; iter < 300; iter++) {
      let maxDelta = 0;
      for (let i = 0; i < deg; i++) {
        let denom = { re: 1, im: 0 };
        for (let j = 0; j < deg; j++) {
          if (i !== j) denom = cMul(denom, cSub(roots[i], roots[j]));
        }
        const delta = cDiv(evalP(roots[i]), denom);
        roots[i] = cSub(roots[i], delta);
        maxDelta = Math.max(maxDelta, Math.hypot(delta.re, delta.im));
      }
      if (maxDelta < 1e-13) break;
    }

    const cleaned = roots.map(r => ({
      re: cleanZero(r.re, 1e-8),
      im: Math.abs(r.im) < 1e-7 ? 0 : cleanZero(r.im, 1e-8)
    }));
    // Sort real roots descending first, then complex pairs
    cleaned.sort((a, b) => {
      if ((a.im === 0) !== (b.im === 0)) return a.im === 0 ? -1 : 1;
      if (Math.abs(b.re - a.re) > 1e-6) return b.re - a.re;
      return b.im - a.im;
    });
    return { status: 'ok', deg, roots: cleaned };
  }

  /* 3. POLYNOMIAL INEQUALITY SOLVER DEGREE 1..4 (WITH DOUBLE-ROOT HANDLING) */
  function solveInequality(rawCoeffs, op) {
    let c = rawCoeffs.map(Number);
    if (c.some(x => !Number.isFinite(x))) return 'Dữ liệu không hợp lệ';
    while (c.length > 1 && Math.abs(c[0]) < 1e-14) c.shift();
    const evalP = (x) => c.reduce((acc, v) => acc * x + v, 0);
    const holds = (val) => {
      if (op === '>') return val > 1e-10;
      if (op === '<') return val < -1e-10;
      if (op === '≥' || op === '>=') return val >= -1e-10;
      return val <= 1e-10;
    };
    const strict = op === '>' || op === '<';
    const fmt = (v) => {
      const rv = cleanZero(v, 1e-8);
      return Number.isInteger(rv) ? String(rv) : String(Number(rv.toPrecision(6)));
    };

    if (c.length === 1) return holds(c[0]) ? '∀x ∈ ℝ (Mọi số thực)' : '∅ (Vô nghiệm)';

    const sol = solvePolynomial(c);
    const realRoots = (sol.roots || []).filter(r => Math.abs(r.im) < 1e-6).map(r => r.re).sort((a, b) => a - b);
    // Deduplicate near-equal roots (double/triple roots)
    const uniq = [];
    for (const r of realRoots) {
      if (!uniq.length || Math.abs(r - uniq[uniq.length - 1]) > 1e-5) uniq.push(r);
    }

    const pts = [-Infinity, ...uniq, Infinity];
    const openInts = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const mid = !Number.isFinite(a) && !Number.isFinite(b) ? 0
        : !Number.isFinite(a) ? b - 1
        : !Number.isFinite(b) ? a + 1
        : (a + b) / 2;
      if (holds(evalP(mid))) openInts.push([a, b]);
    }

    // Merge adjacent intervals if non-strict (<= / >=) includes boundary root
    const merged = [];
    for (const iv of openInts) {
      if (!strict && merged.length && merged[merged.length - 1][1] === iv[0]) {
        merged[merged.length - 1][1] = iv[1];
      } else {
        merged.push(iv.slice());
      }
    }

    // Check isolated roots (e.g. (x-2)^2 <= 0 -> x = 2)
    const isolated = [];
    if (!strict) {
      for (const r of uniq) {
        const covered = merged.some(([a, b]) => r >= a && r <= b);
        if (!covered) isolated.push(r);
      }
    }

    if (merged.length === 1 && merged[0][0] === -Infinity && merged[0][1] === Infinity) {
      return '∀x ∈ ℝ (Mọi số thực)';
    }
    // Check x != r case: (-Inf, r) U (r, Inf)
    if (strict && merged.length === 2 && merged[0][0] === -Infinity && merged[1][1] === Infinity && merged[0][1] === merged[1][0]) {
      return `x ≠ ${fmt(merged[0][1])}`;
    }

    const parts = merged.map(([a, b]) => {
      if (a === -Infinity) return `x ${strict ? '<' : '≤'} ${fmt(b)}`;
      if (b === Infinity) return `x ${strict ? '>' : '≥'} ${fmt(a)}`;
      const lt = strict ? '<' : '≤';
      return `${fmt(a)} ${lt} x ${lt} ${fmt(b)}`;
    });
    for (const r of isolated) parts.push(`x = ${fmt(r)}`);
    return parts.length ? parts.join(' ∪ ') : '∅ (Vô nghiệm)';
  }

  /* 4. CALCULUS: LIMIT, ADAPTIVE SIMPSON INTEGRAL, RICHARDSON DERIVATIVE */
  function computeLimit(evalFn, a) {
    const hs = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
    const sample = (dir) => {
      const vals = [];
      for (const h of hs) {
        try {
          const v = evalFn(a + dir * h);
          if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
        } catch (_) {}
      }
      return vals;
    };
    const left = sample(-1), right = sample(1);
    const analyze = (arr) => {
      if (arr.length < 3) return { type: 'dne' };
      const last = arr[arr.length - 1], prev = arr[arr.length - 2], prev2 = arr[arr.length - 3];
      if (Math.abs(last) > 1e6 && Math.abs(last) > Math.abs(prev) * 3) {
        return { type: last > 0 ? 'pos_inf' : 'neg_inf' };
      }
      if (Math.abs(last - prev) < 1e-4 * Math.max(1, Math.abs(last)) && Math.abs(prev - prev2) < 1e-2 * Math.max(1, Math.abs(prev))) {
        return { type: 'finite', value: cleanZero(last, 1e-8) };
      }
      return { type: 'dne' };
    };
    const L = analyze(left), R = analyze(right);
    if (L.type === 'finite' && R.type === 'finite' && Math.abs(L.value - R.value) < 1e-3 * Math.max(1, Math.abs(L.value))) {
      const avg = cleanZero((L.value + R.value) / 2, 1e-8);
      // Snap very close integers (like sin(x)/x -> 1)
      const nearest = Math.round(avg);
      const val = Math.abs(avg - nearest) < 1e-6 ? nearest : avg;
      return { status: 'finite', value: val, left: L.value, right: R.value };
    }
    if (L.type === 'pos_inf' && R.type === 'pos_inf') return { status: 'pos_inf', value: Infinity };
    if (L.type === 'neg_inf' && R.type === 'neg_inf') return { status: 'neg_inf', value: -Infinity };
    return { status: 'dne', left: L, right: R };
  }

  function computeNumericIntegral(evalFn, a, b) {
    if (a === b) return 0;
    const sign = b < a ? -1 : 1;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const n = 200; // Composite Simpson with 200 subintervals
    const h = (hi - lo) / n;
    let s = evalFn(lo) + evalFn(hi);
    for (let i = 1; i < n; i++) {
      const y = evalFn(lo + i * h);
      if (!Number.isFinite(y)) throw new Error('Math ERROR: Tích phân phân kỳ hoặc không xác định');
      s += (i % 2 === 0 ? 2 : 4) * y;
    }
    return cleanZero(sign * (s * h) / 3, 1e-11);
  }

  function computeNumericDerivative(evalFn, x0) {
    const h1 = 1e-4, h2 = h1 / 2;
    const d1 = (evalFn(x0 + h1) - evalFn(x0 - h1)) / (2 * h1);
    const d2 = (evalFn(x0 + h2) - evalFn(x0 - h2)) / (2 * h2);
    const val = (4 * d2 - d1) / 3; // Richardson extrapolation
    if (!Number.isFinite(val)) throw new Error('Math ERROR');
    return cleanZero(val, 1e-9);
  }

  /* 5. MATRIX OPERATIONS UP TO 7x7 (DET, INV, ADD, SUB, MUL, TRANSPOSE, AX=B) */
  function matDet(A) {
    const n = A.length;
    if (n > 7) throw new Error('Dim ERROR: Hỗ trợ tối đa ma trận 7×7');
    const M = A.map(r => r.map(Number));
    let det = 1;
    for (let i = 0; i < n; i++) {
      let piv = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
      if (Math.abs(M[piv][i]) < 1e-13) return 0;
      if (piv !== i) { const t = M[i]; M[i] = M[piv]; M[piv] = t; det = -det; }
      det *= M[i][i];
      for (let r = i + 1; r < n; r++) {
        const f = M[r][i] / M[i][i];
        for (let c = i; c < n; c++) M[r][c] -= f * M[i][c];
      }
    }
    return cleanZero(det, 1e-10);
  }

  function matInv(A) {
    const n = A.length;
    if (n > 7) throw new Error('Dim ERROR: Hỗ trợ tối đa ma trận 7×7');
    const M = A.map((r, i) => [...r.map(Number), ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
    for (let i = 0; i < n; i++) {
      let piv = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
      if (Math.abs(M[piv][i]) < 1e-12) return null;
      if (piv !== i) { const t = M[i]; M[i] = M[piv]; M[piv] = t; }
      const d = M[i][i];
      for (let c = 0; c < 2 * n; c++) M[i][c] /= d;
      for (let r = 0; r < n; r++) {
        if (r !== i) {
          const f = M[r][i];
          for (let c = 0; c < 2 * n; c++) M[r][c] -= f * M[i][c];
        }
      }
    }
    return M.map(r => r.slice(n).map(v => cleanZero(v, 1e-10)));
  }

  function matTranspose(A) {
    return A[0].map((_, c) => A.map(r => r[c]));
  }

  function matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    return Array.from({ length: m }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        let s = 0;
        for (let p = 0; p < k; p++) s += A[i][p] * B[p][j];
        return cleanZero(s, 1e-10);
      })
    );
  }

  function matSolveAxb(A, bVec) {
    const n = A.length;
    const aug = A.map((r, i) => [...r, bVec[i]]);
    return solveLinearSystem(aug, n);
  }

  /* 6. VECTOR 2D/3D */
  function vecDot(a, b) { return a.reduce((s, v, i) => s + v * b[i], 0); }
  function vecMag(a) { return Math.hypot(...a); }
  function vecCross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  /* 7. STATISTICS UP TO 999 ROWS */
  function parseStatListStrict(raw, maxRows = 999) {
    const parts = String(raw || '').split(/[,;\s\n]+/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return { error: 'Dữ liệu trống' };
    if (parts.length > maxRows) return { error: `Vượt quá giới hạn ${maxRows} dòng dữ liệu` };
    const out = [];
    for (const p of parts) {
      const cleaned = p.replace(/−/g, '-');
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)) {
        return { error: `Dữ liệu không hợp lệ: "${p}"` };
      }
      const n = Number(cleaned);
      if (!Number.isFinite(n)) return { error: `Dữ liệu không hợp lệ: "${p}"` };
      out.push(n);
    }
    return { values: out };
  }

  function calcStats1Var(xs) {
    const n = xs.length;
    const sum = xs.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const sumSq = xs.reduce((a, b) => a + b * b, 0);
    const varPop = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    const varSamp = n > 1 ? xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : NaN;
    const sorted = xs.slice().sort((a, b) => a - b);
    const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    return { n, sum, mean, sumSq, varPop, stdPop: Math.sqrt(varPop), varSamp, stdSamp: Math.sqrt(varSamp), median: med, min: sorted[0], max: sorted[n - 1] };
  }

  /* 8. DISCRETE INVERSE DISTRIBUTIONS (BINOMIAL & POISSON QUANTILE) */
  function binomPm(k, n, p) {
    if (k < 0 || k > n || p < 0 || p > 1) return NaN;
    // Log-gamma / stable multiplicative formula
    let c = 1;
    const r = Math.min(k, n - k);
    for (let i = 1; i <= r; i++) c = c * (n - r + i) / i;
    return c * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }

  function invBinom(area, n, p) {
    if (!(area > 0 && area <= 1) || !Number.isInteger(n) || n < 1 || p < 0 || p > 1) return NaN;
    let cdf = 0;
    for (let k = 0; k <= n; k++) {
      cdf += binomPm(k, n, p);
      if (cdf >= area - 1e-12) return k;
    }
    return n;
  }

  function invPois(area, lam) {
    if (!(area > 0 && area <= 1) || !(lam > 0)) return NaN;
    let pmf = Math.exp(-lam), cdf = pmf, k = 0;
    while (cdf < area - 1e-12 && k < 10000) {
      k++;
      pmf *= lam / k;
      cdf += pmf;
    }
    return k;
  }

  /* 9. CHEMICAL FORMULA MOLAR MASS PARSER (SUPPORTS NESTED (), [], HYDRATES ·) */
  function parseChemicalFormula(formula, elementsBySym) {
    const raw = String(formula || '').trim();
    if (!raw) return { error: 'Vui lòng nhập công thức hóa học (VD: H2SO4, Ca(OH)2, CuSO4·5H2O)' };
    const segments = raw.split(/[·•*]/).map(s => s.trim()).filter(Boolean);
    const totalCounts = {};

    for (const seg of segments) {
      let mult = 1;
      let s = seg;
      const leadM = s.match(/^(\d+(?:\.\d+)?)\s*(.+)$/);
      if (leadM) { mult = parseFloat(leadM[1]); s = leadM[2]; }

      const stack = [{}];
      let i = 0;
      while (i < s.length) {
        const ch = s[i];
        if (ch === '(' || ch === '[') {
          stack.push({});
          i++;
        } else if (ch === ')' || ch === ']') {
          if (stack.length <= 1) return { error: 'Lỗi ngoặc không cân bằng trong công thức hóa học' };
          i++;
          let numStr = '';
          while (i < s.length && /[0-9.]/.test(s[i])) numStr += s[i++];
          const factor = numStr ? parseFloat(numStr) : 1;
          if (!Number.isFinite(factor) || factor <= 0) return { error: 'Chỉ số nguyên tử không hợp lệ' };
          const top = stack.pop();
          const cur = stack[stack.length - 1];
          for (const [el, cnt] of Object.entries(top)) cur[el] = (cur[el] || 0) + cnt * factor;
        } else if (/[A-Z]/.test(ch)) {
          let sym = ch;
          i++;
          while (i < s.length && /[a-z]/.test(s[i])) sym += s[i++];
          if (!elementsBySym[sym]) return { error: `Nguyên tố không tồn tại: "${sym}"` };
          let numStr = '';
          while (i < s.length && /[0-9.]/.test(s[i])) numStr += s[i++];
          const cnt = numStr ? parseFloat(numStr) : 1;
          if (!Number.isFinite(cnt) || cnt <= 0) return { error: `Chỉ số không hợp lệ sau ${sym}` };
          const cur = stack[stack.length - 1];
          cur[sym] = (cur[sym] || 0) + cnt;
        } else if (/\s/.test(ch)) {
          i++;
        } else {
          return { error: `Ký tự không hợp lệ trong công thức: "${ch}"` };
        }
      }
      if (stack.length !== 1) return { error: 'Thiếu dấu ngoặc đóng trong công thức hóa học' };
      for (const [el, cnt] of Object.entries(stack[0])) {
        totalCounts[el] = (totalCounts[el] || 0) + cnt * mult;
      }
    }

    let molarMass = 0;
    const breakdown = [];
    for (const [sym, cnt] of Object.entries(totalCounts)) {
      const el = elementsBySym[sym];
      const mass = el.mass * cnt;
      molarMass += mass;
      breakdown.push({ sym, name: el.name, z: el.z, count: cnt, atomicMass: el.mass, subtotal: mass });
    }
    for (const b of breakdown) b.percent = molarMass > 0 ? (b.subtotal / molarMass) * 100 : 0;
    return { formula: raw, molarMass, breakdown };
  }

  const CasioSolvers = {
    solveLinearSystem,
    solvePolynomial,
    solveInequality,
    computeLimit,
    computeNumericIntegral,
    computeNumericDerivative,
    matDet,
    matInv,
    matTranspose,
    matMul,
    matSolveAxb,
    vecDot,
    vecMag,
    vecCross3,
    parseStatListStrict,
    calcStats1Var,
    binomPm,
    invBinom,
    invPois,
    parseChemicalFormula
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioSolvers;
  if (root) root.CasioSolvers = CasioSolvers;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

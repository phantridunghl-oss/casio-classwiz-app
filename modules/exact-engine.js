/* =============================================================================
   MODULE: CasioExactEngine (Exact BigInt Rational + Square-Free Radical Engine)
   Works in both Browser (globalThis.CasioExactEngine) and Node.js (module.exports)
   ============================================================================= */
(function (root) {
  'use strict';

  function absBig(n) { return n < 0n ? -n : n; }

  function gcdBig(a, b) {
    a = absBig(a); b = absBig(b);
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a;
  }

  function lcmBig(a, b) {
    if (a === 0n || b === 0n) return 0n;
    return absBig(a / gcdBig(a, b) * b);
  }

  function isqrtBig(n) {
    if (n < 0n) throw new Error('Math ERROR');
    if (n < 2n) return n;
    let x = n, y = (x + 1n) >> 1n;
    while (y < x) { x = y; y = (x + n / x) >> 1n; }
    return x;
  }

  // Factor square part out of positive integer n: n = out^2 * inside (inside square-free)
  function factorSquareFree(n) {
    n = BigInt(n);
    if (n < 0n) throw new Error('Math ERROR');
    if (n === 0n) return { out: 0n, inside: 1n };
    // Limit factorization for gigantic numbers to avoid UI freeze
    if (n > 1000000000000n) {
      const r = isqrtBig(n);
      if (r * r === n) return { out: r, inside: 1n };
      return { out: 1n, inside: n };
    }
    let out = 1n;
    let rem = n;
    let count = 0;
    while (rem % 2n === 0n) { rem /= 2n; count++; }
    if (count >= 2) out *= 2n ** BigInt(Math.floor(count / 2));
    if (count % 2 === 1) rem *= 2n; // restore single factor 2 into inside
    // Better: track inside directly
    rem = n; out = 1n; let inside = 1n;
    let p = 2n;
    while (p * p <= rem && p <= 1000000n) {
      let c = 0n;
      while (rem % p === 0n) { rem /= p; c++; }
      if (c > 0n) {
        out *= p ** (c / 2n);
        if (c % 2n === 1n) inside *= p;
      }
      p += (p === 2n ? 1n : 2n);
    }
    if (rem > 1n) inside *= rem;
    return { out, inside };
  }

  class ExactFrac {
    constructor(n, d = 1n) {
      n = BigInt(n); d = BigInt(d);
      if (d === 0n) throw new Error('Math ERROR: Chia cho 0');
      if (d < 0n) { n = -n; d = -d; }
      if (n === 0n) { this.n = 0n; this.d = 1n; return; }
      const g = gcdBig(n, d);
      this.n = n / g;
      this.d = d / g;
    }

    static fromString(str) {
      const s = String(str).trim();
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return null;
      const m = s.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
      if (!m) return null;
      const sign = m[1] === '-' ? -1n : 1n;
      const intPart = m[2] || '0';
      const fracPart = m[3] || '';
      const exp = m[4] ? parseInt(m[4], 10) : 0;
      if (Math.abs(exp) > 120) return null;
      const digits = BigInt((intPart + fracPart) || '0') * sign;
      const shift = exp - fracPart.length;
      if (shift >= 0) return new ExactFrac(digits * (10n ** BigInt(shift)), 1n);
      return new ExactFrac(digits, 10n ** BigInt(-shift));
    }

    isZero() { return this.n === 0n; }
    isOne() { return this.n === 1n && this.d === 1n; }
    isInt() { return this.d === 1n; }
    isNeg() { return this.n < 0n; }
    abs() { return new ExactFrac(absBig(this.n), this.d); }
    neg() { return new ExactFrac(-this.n, this.d); }
    add(o) { return new ExactFrac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new ExactFrac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new ExactFrac(this.n * o.n, this.d * o.d); }
    div(o) {
      if (o.n === 0n) throw new Error('Math ERROR: Chia cho 0');
      return new ExactFrac(this.n * o.d, this.d * o.n);
    }
    powInt(k) {
      k = Number(k);
      if (!Number.isInteger(k) || Math.abs(k) > 200) return null;
      if (k === 0) return new ExactFrac(1n, 1n);
      if (k < 0) {
        if (this.n === 0n) throw new Error('Math ERROR: Chia cho 0');
        return new ExactFrac(this.d, this.n).powInt(-k);
      }
      const bk = BigInt(k);
      const res = new ExactFrac(this.n ** bk, this.d ** bk);
      if (res.n.toString().length > 150 || res.d.toString().length > 150) return null;
      return res;
    }
    equals(o) { return this.n === o.n && this.d === o.d; }
    toNumber() {
      if (this.d === 1n && absBig(this.n) < 9007199254740991n) return Number(this.n);
      // High-precision scaling for large BigInt division
      const sign = this.n < 0n ? -1 : 1;
      const an = absBig(this.n);
      const scale = 10n ** 18n;
      const q = (an * scale) / this.d;
      return sign * (Number(q) / 1e18);
    }
    toText() {
      if (this.d === 1n) return this.n < 0n ? '−' + (-this.n).toString() : this.n.toString();
      const s = this.n < 0n ? '−' : '';
      return `${s}${absBig(this.n)}/${this.d}`;
    }
    toHtml() {
      if (this.d === 1n) return this.toText();
      const s = this.n < 0n ? '−' : '';
      return `${s}<span class="mp-frac"><span class="mp-num">${absBig(this.n)}</span><span class="mp-den">${this.d}</span></span>`;
    }
  }

  // ExactVal: represents sum_{r} c_r * sqrt(r) + piCoeff * pi
  // exactOrigin: true when derived from exact integers/fractions/radicals/special functions;
  //              false when derived from decimal literals (so we don't falsely force decimal -> fraction)
  class ExactVal {
    constructor(termsMap = null, piCoeff = null, exactOrigin = true) {
      this.terms = new Map(); // key: BigInt (square-free >= 1n), val: ExactFrac (non-zero)
      if (termsMap) {
        for (const [k, v] of termsMap.entries()) {
          const bk = BigInt(k);
          if (!v.isZero()) this.terms.set(bk, v);
        }
      }
      this.piCoeff = (piCoeff && !piCoeff.isZero()) ? piCoeff : null;
      this.exactOrigin = exactOrigin;
    }

    static zero(exactOrigin = true) { return new ExactVal(null, null, exactOrigin); }
    static fromInt(n) { return ExactVal.fromFrac(new ExactFrac(BigInt(n), 1n), true); }
    static fromFrac(f, exactOrigin = true) {
      const m = new Map();
      if (!f.isZero()) m.set(1n, f);
      return new ExactVal(m, null, exactOrigin);
    }
    static fromSqrt(radicand, coeff = new ExactFrac(1n, 1n)) {
      const { out, inside } = factorSquareFree(radicand);
      const c = coeff.mul(new ExactFrac(out, 1n));
      const m = new Map();
      if (!c.isZero()) m.set(inside, c);
      return new ExactVal(m, null, true);
    }
    static pi(coeff = new ExactFrac(1n, 1n)) {
      return new ExactVal(null, coeff, true);
    }

    isZero() { return this.terms.size === 0 && !this.piCoeff; }
    isPureRational() {
      if (this.piCoeff) return false;
      if (this.terms.size === 0) return true;
      return this.terms.size === 1 && this.terms.has(1n);
    }
    getRational() {
      if (!this.isPureRational()) return null;
      return this.terms.get(1n) || new ExactFrac(0n, 1n);
    }
    isPurePi() { return this.terms.size === 0 && !!this.piCoeff; }

    neg() {
      const m = new Map();
      for (const [k, v] of this.terms.entries()) m.set(k, v.neg());
      return new ExactVal(m, this.piCoeff ? this.piCoeff.neg() : null, this.exactOrigin);
    }

    add(o) {
      const m = new Map(this.terms);
      for (const [k, v] of o.terms.entries()) {
        const cur = m.get(k);
        const nxt = cur ? cur.add(v) : v;
        if (nxt.isZero()) m.delete(k); else m.set(k, nxt);
      }
      if (m.size > 6) return null; // Too many distinct radicals -> fall back to numeric
      let piC = this.piCoeff;
      if (o.piCoeff) piC = piC ? piC.add(o.piCoeff) : o.piCoeff;
      if (piC && piC.isZero()) piC = null;
      return new ExactVal(m, piC, this.exactOrigin && o.exactOrigin);
    }

    sub(o) { return this.add(o.neg()); }

    mul(o) {
      // Disallow pi * pi or pi * radical (keep clean linear form)
      if (this.piCoeff && o.piCoeff) return null;
      if (this.piCoeff && !o.isPureRational()) return null;
      if (o.piCoeff && !this.isPureRational()) return null;
      const origin = this.exactOrigin && o.exactOrigin;
      if (this.piCoeff && o.isPureRational()) {
        const r = o.getRational();
        const m = new Map();
        const t1 = this.terms.get(1n);
        if (t1) { const p = t1.mul(r); if (!p.isZero()) m.set(1n, p); }
        const pc = this.piCoeff.mul(r);
        return new ExactVal(m, pc.isZero() ? null : pc, origin);
      }
      if (o.piCoeff && this.isPureRational()) return o.mul(this);

      const m = new Map();
      for (const [k1, v1] of this.terms.entries()) {
        for (const [k2, v2] of o.terms.entries()) {
          const prod = k1 * k2;
          const { out, inside } = factorSquareFree(prod);
          const coeff = v1.mul(v2).mul(new ExactFrac(out, 1n));
          if (!coeff.isZero()) {
            const cur = m.get(inside);
            const nxt = cur ? cur.add(coeff) : coeff;
            if (nxt.isZero()) m.delete(inside); else m.set(inside, nxt);
          }
        }
      }
      if (m.size > 6) return null;
      return new ExactVal(m, null, origin);
    }

    div(o) {
      if (o.isZero()) throw new Error('Math ERROR: Chia cho 0');
      const origin = this.exactOrigin && o.exactOrigin;
      // Division by pure rational
      if (o.isPureRational()) {
        const r = o.getRational();
        const inv = new ExactFrac(r.d, r.n);
        return this.mul(ExactVal.fromFrac(inv, origin));
      }
      // Division of pure pi by pure pi -> rational!
      if (this.isPurePi() && o.isPurePi()) {
        return ExactVal.fromFrac(this.piCoeff.div(o.piCoeff), origin);
      }
      if (this.piCoeff || o.piCoeff) return null;
      // Division by single radical term c * sqrt(k)
      if (o.terms.size === 1) {
        const [[k, c]] = o.terms.entries();
        // 1 / (c * sqrt(k)) = sqrt(k) / (c * k)
        const inv = ExactVal.fromSqrt(k, new ExactFrac(1n, 1n).div(c.mul(new ExactFrac(k, 1n))));
        inv.exactOrigin = origin;
        return this.mul(inv);
      }
      // Division by 2-term radical a*sqrt(k1) + b*sqrt(k2) -> multiply by conjugate
      if (o.terms.size === 2) {
        const entries = [...o.terms.entries()];
        const [k1, c1] = entries[0];
        const [k2, c2] = entries[1];
        const conjMap = new Map([[k1, c1], [k2, c2.neg()]]);
        const conj = new ExactVal(conjMap, null, origin);
        // denom = c1^2 * k1 - c2^2 * k2
        const denom = c1.mul(c1).mul(new ExactFrac(k1, 1n)).sub(c2.mul(c2).mul(new ExactFrac(k2, 1n)));
        if (denom.isZero()) throw new Error('Math ERROR: Chia cho 0');
        const num = this.mul(conj);
        if (!num) return null;
        return num.div(ExactVal.fromFrac(denom, origin));
      }
      return null;
    }

    powInt(k) {
      if (!Number.isInteger(k) || Math.abs(k) > 20) return null;
      if (this.isPureRational()) {
        const r = this.getRational().powInt(k);
        return r ? ExactVal.fromFrac(r, this.exactOrigin) : null;
      }
      if (this.piCoeff) return null;
      if (k === 0) return ExactVal.fromInt(1);
      if (k < 0) {
        const pos = this.powInt(-k);
        return pos ? ExactVal.fromInt(1).div(pos) : null;
      }
      let acc = ExactVal.fromInt(1);
      acc.exactOrigin = this.exactOrigin;
      for (let i = 0; i < k; i++) {
        acc = acc.mul(this);
        if (!acc) return null;
      }
      return acc;
    }

    sqrt() {
      if (!this.isPureRational()) return null;
      const r = this.getRational();
      if (r.isNeg()) return null; // complex handled elsewhere
      if (r.isZero()) return ExactVal.zero(this.exactOrigin);
      // sqrt(n/d) = sqrt(n*d) / d
      const prod = r.n * r.d;
      const { out, inside } = factorSquareFree(prod);
      const coeff = new ExactFrac(out, r.d);
      const m = new Map();
      m.set(inside, coeff);
      return new ExactVal(m, null, this.exactOrigin);
    }

    toNumber() {
      let s = 0;
      for (const [k, c] of this.terms.entries()) {
        s += c.toNumber() * (k === 1n ? 1 : Math.sqrt(Number(k)));
      }
      if (this.piCoeff) s += this.piCoeff.toNumber() * Math.PI;
      return s;
    }

    // Format single or combined-denominator exact expression (text & HTML)
    toDisplay() {
      if (this.isZero()) return { text: '0', html: '0', isExact: true };
      const keys = [...this.terms.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      const termCount = keys.length + (this.piCoeff ? 1 : 0);

      // Combine multiple terms over a common denominator (authentic Casio e.g. (1+2√3)/2)
      if (termCount > 1) {
        let commonD = 1n;
        for (const k of keys) commonD = lcmBig(commonD, this.terms.get(k).d);
        if (this.piCoeff) commonD = lcmBig(commonD, this.piCoeff.d);
        if (commonD > 1n && commonD <= 100000n) {
          const numT = [];
          const numH = [];
          const pushIntTerm = (scaledN, symT, symH) => {
            if (scaledN === 0n) return;
            const neg = scaledN < 0n;
            const absN = absBig(scaledN);
            const sign = neg ? '−' : (numT.length === 0 ? '' : '+');
            if (!symT) {
              numT.push(`${sign}${absN}`);
              numH.push(`${sign}${absN}`);
            } else {
              const mag = absN === 1n ? '' : absN.toString();
              numT.push(`${sign}${mag}${symT}`);
              numH.push(`${sign}${mag}${symH}`);
            }
          };
          const radSvg = (k) => `<span class="mp-sqrt"><svg class="mp-rad-svg" viewBox="0 0 8 14" preserveAspectRatio="none"><path d="M0.6 8.2 L2.1 8.2 L3.7 13.2 L6.6 0.8 L8 0.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/></svg><span class="mp-rad-body">${k}</span></span>`;
          for (const k of keys) {
            const c = this.terms.get(k);
            const scaledN = c.n * (commonD / c.d);
            if (k === 1n) pushIntTerm(scaledN, '', '');
            else pushIntTerm(scaledN, `√${k}`, radSvg(k));
          }
          if (this.piCoeff) {
            const scaledN = this.piCoeff.n * (commonD / this.piCoeff.d);
            pushIntTerm(scaledN, 'π', 'π');
          }
          const topText = numT.join('');
          const topHtml = numH.join('');
          return {
            text: `(${topText})/${commonD}`,
            html: `<span class="mp-frac"><span class="mp-num">${topHtml}</span><span class="mp-den">${commonD}</span></span>`,
            isExact: true
          };
        }
      }

      const partsT = [];
      const partsH = [];

      const pushTerm = (coeff, symT, symH) => {
        const neg = coeff.isNeg();
        const absC = coeff.abs();
        const isFirst = partsT.length === 0;
        const sign = neg ? '−' : (isFirst ? '' : '+');

        if (!symT) {
          // Pure rational term
          partsT.push(`${sign}${absC.toText()}`);
          partsH.push(`${sign}${absC.toHtml()}`);
          return;
        }
        // Term with symbol (sqrt(k) or pi)
        if (absC.d === 1n) {
          const mag = absC.n === 1n ? '' : absC.n.toString();
          partsT.push(`${sign}${mag}${symT}`);
          partsH.push(`${sign}${mag}${symH}`);
        } else {
          const numStr = absC.n === 1n ? '' : absC.n.toString();
          partsT.push(`${sign}${numStr}${symT}/${absC.d}`);
          partsH.push(`${sign}<span class="mp-frac"><span class="mp-num">${numStr}${symH}</span><span class="mp-den">${absC.d}</span></span>`);
        }
      };

      for (const k of keys) {
        const c = this.terms.get(k);
        if (k === 1n) {
          pushTerm(c, '', '');
        } else {
          pushTerm(c, `√(${k})`, `<span class="mp-sqrt"><svg class="mp-rad-svg" viewBox="0 0 8 14" preserveAspectRatio="none"><path d="M0.6 8.2 L2.1 8.2 L3.7 13.2 L6.6 0.8 L8 0.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/></svg><span class="mp-rad-body">${k}</span></span>`);
        }
      }
      if (this.piCoeff) {
        pushTerm(this.piCoeff, 'π', 'π');
      }

      // Clean √(3) -> √3 when single simple integer
      const text = partsT.join('').replace(/√\((\d+)\)/g, '√$1');
      const html = partsH.join('');
      return { text, html, isExact: true };
    }
  }

  // Exact trigonometric values for angles in multiples of 15 degrees
  function exactTrigDeg(fn, degFrac) {
    // Normalize degFrac mod 360
    if (!degFrac) return null;
    // Check if degFrac is multiple of 15 degrees: (degFrac / 15) must be integer
    const q = degFrac.div(new ExactFrac(15n, 1n));
    if (!q.isInt()) return null;
    let m = Number(((q.n % 24n) + 24n) % 24n); // 0..23 representing m * 15 deg
    const deg = m * 15;

    const F = (n, d = 1n) => ExactVal.fromFrac(new ExactFrac(BigInt(n), BigInt(d)));
    const S = (rad, n = 1n, d = 1n) => ExactVal.fromSqrt(BigInt(rad), new ExactFrac(BigInt(n), BigInt(d)));

    // First quadrant 0, 15, 30, 45, 60, 75, 90
    function sinQ1(a) {
      if (a === 0) return F(0);
      if (a === 15) return S(6, 1, 4).sub(S(2, 1, 4));
      if (a === 30) return F(1, 2);
      if (a === 45) return S(2, 1, 2);
      if (a === 60) return S(3, 1, 2);
      if (a === 75) return S(6, 1, 4).add(S(2, 1, 4));
      if (a === 90) return F(1);
      return null;
    }

    function sinDeg(a) {
      if (a <= 90) return sinQ1(a);
      if (a <= 180) return sinQ1(180 - a);
      if (a <= 270) return sinQ1(a - 180).neg();
      return sinQ1(360 - a).neg();
    }

    function cosDeg(a) {
      return sinDeg((a + 90) % 360);
    }

    if (fn === 'sin') return sinDeg(deg);
    if (fn === 'cos') return cosDeg(deg);
    if (fn === 'tan') {
      if (deg === 90 || deg === 270) throw new Error('Math ERROR');
      const s = sinDeg(deg), c = cosDeg(deg);
      return s && c ? s.div(c) : null;
    }
    return null;
  }

  function exactTrig(fn, argExact, angleUnit) {
    if (!argExact) return null;
    if (angleUnit === 'DEG') {
      if (!argExact.isPureRational()) return null;
      return exactTrigDeg(fn, argExact.getRational());
    }
    if (angleUnit === 'GRA') {
      if (!argExact.isPureRational()) return null;
      // 100 GRA = 90 DEG -> deg = gra * 9 / 10
      const deg = argExact.getRational().mul(new ExactFrac(9n, 10n));
      return exactTrigDeg(fn, deg);
    }
    if (angleUnit === 'RAD') {
      if (argExact.isZero()) return exactTrigDeg(fn, new ExactFrac(0n, 1n));
      if (argExact.isPurePi()) {
        // piCoeff * pi rad = piCoeff * 180 deg
        const deg = argExact.piCoeff.mul(new ExactFrac(180n, 1n));
        return exactTrigDeg(fn, deg);
      }
    }
    return null;
  }

  // Exact log_base(val) when val = base^(p/q) for small integers
  function exactLogBase(baseFrac, valFrac) {
    if (!baseFrac || !valFrac || !baseFrac.isInt() || baseFrac.n <= 1n) return null;
    if (valFrac.isNeg() || valFrac.isZero()) throw new Error('Math ERROR');
    const b = baseFrac.n;
    // Check if n and d are exact powers of b
    const logPow = (num) => {
      if (num === 1n) return 0n;
      let k = 0n, cur = num;
      while (cur % b === 0n && k < 100n) { cur /= b; k++; }
      return cur === 1n ? k : null;
    };
    const kn = logPow(valFrac.n);
    const kd = logPow(valFrac.d);
    if (kn !== null && kd !== null) return ExactVal.fromInt(kn - kd);
    return null;
  }

  function factorialBig(n) {
    if (!Number.isInteger(n) || n < 0) throw new Error('Math ERROR');
    if (n > 500) throw new Error('Math ERROR: Tràn số giai thừa');
    let res = 1n;
    for (let i = 2n; i <= BigInt(n); i++) res *= i;
    return res;
  }

  function nPrBig(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) throw new Error('Math ERROR');
    if (n > 500) throw new Error('Math ERROR');
    let res = 1n;
    for (let i = BigInt(n - r + 1); i <= BigInt(n); i++) res *= i;
    return res;
  }

  function nCrBig(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) throw new Error('Math ERROR');
    if (n > 500) throw new Error('Math ERROR');
    r = Math.min(r, n - r);
    let num = 1n, den = 1n;
    for (let i = 1n; i <= BigInt(r); i++) {
      num *= BigInt(n) - i + 1n;
      den *= i;
    }
    return num / den;
  }

  const CasioExactEngine = {
    ExactFrac,
    ExactVal,
    absBig,
    gcdBig,
    lcmBig,
    isqrtBig,
    factorSquareFree,
    exactTrig,
    exactLogBase,
    factorialBig,
    nPrBig,
    nCrBig
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioExactEngine;
  if (root) root.CasioExactEngine = CasioExactEngine;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

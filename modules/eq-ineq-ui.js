/* =============================================================================
   MODULE: CasioEqIneqUI (Grid Navigation, Exact Polynomial/System/Inequality
   LCD Result Pages with Radicals, Fractions, Extrema & S⇔D Toggling)
   Works in both Browser (globalThis.CasioEqIneqUI) and Node.js
   ============================================================================= */
(function (root) {
  'use strict';

  const RAD_SVG = '<svg class="mp-rad-svg" viewBox="0 0 8 14" preserveAspectRatio="none"><path d="M0.6 8.2 L2.1 8.2 L3.7 13.2 L6.6 0.8 L8 0.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square" stroke-linejoin="miter" vector-effect="non-scaling-stroke"/></svg>';

  function getExact() {
    if (root && root.CasioExactEngine) return root.CasioExactEngine;
    return null;
  }

  function getSolvers() {
    if (root && root.CasioSolvers) return root.CasioSolvers;
    return null;
  }

  function defaultFmtNum(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return 'Math ERROR';
    if (Math.abs(n) < 1e-12) return '0';
    return String(Number(n.toPrecision(10))).replace('-', '−');
  }

  function gcdInt(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  function lcmInt(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (!a || !b) return 1;
    return (a / gcdInt(a, b)) * b;
  }

  function simplifySqrtInt(n) {
    n = Math.round(Math.abs(n));
    if (n === 0) return [0, 1];
    let out = 1, rem = n;
    for (let f = 2; f * f <= rem; f += (f === 2 ? 1 : 2)) {
      while (rem % (f * f) === 0) { out *= f; rem /= (f * f); }
    }
    return [out, rem];
  }

  function toFractionApprox(val, maxDen = 10000) {
    if (!Number.isFinite(val)) return null;
    const abs = Math.abs(val);
    if (abs < 1e-12) return null;
    if (Math.abs(val - Math.round(val)) < 1e-10) return null;
    if (abs < 1e-6 || abs > 1e6) return null;
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = val;
    for (let i = 0; i < 18; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h; k2 = k1; k1 = k;
      if (Math.abs(val - h1 / k1) <= 1e-10 * Math.max(1, abs)) {
        return k1 <= 1 ? null : { n: h1, d: k1 };
      }
      const rem = b - a;
      if (Math.abs(rem) < 1e-12) break;
      b = 1 / rem;
    }
    return null;
  }

  function fmtRationalVal(val, formatNumFn = defaultFmtNum, maxDen = 10000) {
    const clean = (typeof val === 'number' && Math.abs(val) < 1e-12) ? 0 : val;
    const dec = formatNumFn(clean);
    if (!Number.isFinite(clean)) return { text: dec, html: null, decText: dec, isExact: false };
    if (Math.abs(clean - Math.round(clean)) < 1e-10) {
      const iv = Math.round(clean);
      const txt = iv === 0 ? '0' : String(iv).replace('-', '−');
      return { text: txt, html: null, decText: txt, isExact: true };
    }
    const fr = toFractionApprox(clean, maxDen);
    if (fr) {
      const sgn = fr.n < 0 ? '−' : '';
      const an = Math.abs(fr.n);
      return {
        text: `${sgn}${an}/${fr.d}`,
        html: `${sgn}<span class="mp-frac"><span class="mp-num">${an}</span><span class="mp-den">${fr.d}</span></span>`,
        decText: dec,
        isExact: true
      };
    }
    return { text: dec, html: null, decText: dec, isExact: false };
  }

  function fmtComplexDec(re, im, formatNumFn = defaultFmtNum) {
    const r = Math.abs(re) < 1e-11 ? 0 : re;
    const i = Math.abs(im) < 1e-11 ? 0 : im;
    if (i === 0) return formatNumFn(r);
    const iAbs = Math.abs(i);
    const iStr = Math.abs(iAbs - 1) < 1e-10 ? 'i' : `${formatNumFn(iAbs)}i`;
    if (r === 0) return (i < 0 ? '−' : '') + iStr;
    return `${formatNumFn(r)}${i < 0 ? '−' : '+'}${iStr}`;
  }

  function scaleToIntegers(coeffs, maxDen = 1000) {
    const nums = [];
    const dens = [];
    for (const v of coeffs) {
      if (!Number.isFinite(v)) return null;
      if (Math.abs(v - Math.round(v)) < 1e-10) {
        nums.push(Math.round(v));
        dens.push(1);
      } else {
        const fr = toFractionApprox(v, maxDen);
        if (!fr) return null;
        nums.push(fr.n);
        dens.push(fr.d);
      }
    }
    let scale = 1;
    for (const d of dens) scale = lcmInt(scale, d);
    if (scale > 1000) return null;
    const scaled = nums.map((n, i) => n * (scale / dens[i]));
    if (scaled.some(x => Math.abs(x) > 1e7)) return null;
    return scaled;
  }

  function buildRadicalExpr(sRe, sK, radR, sDen, sgn, isImag = false) {
    const iSuffix = isImag ? 'i' : '';
    const radHtml = radR === 1
      ? `${sK === 1 ? (isImag ? '' : '1') : sK}${iSuffix}`
      : `${sK === 1 ? '' : sK}<span class="mp-sqrt">${RAD_SVG}<span class="mp-rad-body">${radR}</span></span>${iSuffix}`;
    const radText = radR === 1
      ? `${sK === 1 ? (isImag ? '' : '1') : sK}${iSuffix}`
      : `${sK === 1 ? '' : sK}√${radR}${iSuffix}`;

    const reTxt = sRe === 0 ? '' : (sRe < 0 ? `−${Math.abs(sRe)}` : `${sRe}`);
    const topH = sRe === 0 ? `${sgn === '−' ? '−' : ''}${radHtml}` : `${reTxt}${sgn}${radHtml}`;
    const topT = sRe === 0 ? `${sgn === '−' ? '−' : ''}${radText}` : `${reTxt}${sgn}${radText}`;

    if (sDen === 1) return { text: topT, html: topH };
    const needParen = sRe !== 0 || sgn === '−';
    return {
      text: needParen && sRe !== 0 ? `(${topT})/${sDen}` : `${topT}/${sDen}`,
      html: `<span class="mp-frac"><span class="mp-num">${topH}</span><span class="mp-den">${sDen}</span></span>`
    };
  }

  // Pressing = / EXE in Equation/Inequality coefficient grid
  function advanceGridOnEnter(currentIdx, totalCells, isEditing) {
    if (totalCells <= 0) return { action: 'solve', nextIdx: 0 };
    if (currentIdx < totalCells - 1) {
      return { action: 'next', nextIdx: currentIdx + 1 };
    }
    if (isEditing) {
      return { action: 'confirm', nextIdx: currentIdx };
    }
    return { action: 'solve', nextIdx: currentIdx };
  }

  function buildSimResultPages(coeffs, n, lang = 'vi', formatNumFn = defaultFmtNum) {
    const S = getSolvers();
    const names = ['x', 'y', 'z', 't', 'u', 'v'].slice(0, n);
    const rows = [];
    for (let r = 0; r < n; r++) rows.push(coeffs.slice(r * (n + 1), (r + 1) * (n + 1)));

    if (S) {
      const res = S.solveLinearSystem(rows, n);
      if (res.status === 'no_solution') return [{ msg: lang === 'en' ? 'No Solution' : 'Vô nghiệm' }];
      if (res.status === 'infinite') return [{ msg: lang === 'en' ? 'Infinite Solutions' : 'Vô số nghiệm' }];
      if (res.status === 'unique') {
        return names.map((nm, i) => {
          const val = res.values[i];
          if (res.isExact && res.exact && res.exact[i]) {
            const ef = res.exact[i];
            const decText = formatNumFn(val);
            return {
              top: '',
              label: `${nm}=`,
              text: ef.toText(),
              html: ef.isInt() ? null : ef.toHtml(),
              decText,
              val
            };
          }
          const fv = fmtRationalVal(val, formatNumFn, 10000);
          return { top: '', label: `${nm}=`, text: fv.text, html: fv.html, decText: fv.decText, val };
        });
      }
      return [{ msg: res.message || 'Math ERROR' }];
    }

    // Minimal fallback Gaussian elimination if CasioSolvers is unavailable
    const M = rows.map(r => r.slice());
    let row = 0;
    for (let col = 0; col < n && row < n; col++) {
      let piv = row;
      for (let r = row + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < 1e-12) continue;
      [M[row], M[piv]] = [M[piv], M[row]];
      const div = M[row][col];
      for (let c = col; c <= n; c++) M[row][c] /= div;
      for (let r = 0; r < n; r++) if (r !== row) { const f = M[r][col]; for (let c = col; c <= n; c++) M[r][c] -= f * M[row][c]; }
      row++;
    }
    for (let r = row; r < n; r++) if (Math.abs(M[r][n]) > 1e-9) return [{ msg: lang === 'en' ? 'No Solution' : 'Vô nghiệm' }];
    if (row < n) return [{ msg: lang === 'en' ? 'Infinite Solutions' : 'Vô số nghiệm' }];
    return names.map((nm, i) => {
      const fv = fmtRationalVal(M[i][n], formatNumFn, 10000);
      return { top: '', label: `${nm}=`, text: fv.text, html: fv.html, decText: fv.decText, val: M[i][n] };
    });
  }

  function buildPolyResultPages(rawCoeffs, lang = 'vi', formatNumFn = defaultFmtNum, includeCubicExtremum = true) {
    const c = rawCoeffs.map(Number);
    if (c.some(x => !Number.isFinite(x))) return [{ msg: 'Math ERROR' }];
    while (c.length > 1 && Math.abs(c[0]) < 1e-12) c.shift();
    const deg = c.length - 1;

    if (deg <= 0) {
      const isInf = Math.abs(c[0]) < 1e-12;
      return [{
        msg: isInf
          ? (lang === 'en' ? 'Infinite Solutions' : 'Vô số nghiệm')
          : (lang === 'en' ? 'No Solution' : 'Vô nghiệm')
      }];
    }

    if (deg === 1) {
      const val = -c[1] / c[0];
      const fv = fmtRationalVal(val, formatNumFn, 10000);
      return [{ top: 'ax+b=0', label: 'x=', text: fv.text, html: fv.html, decText: fv.decText, val }];
    }

    if (deg === 2) {
      const [a, b, k] = c;
      const topPoly = 'ax²+bx+c=0';
      const pages = [];
      const disc = b * b - 4 * a * k;
      const scaled = scaleToIntegers([a, b, k], 1000);

      if (Math.abs(disc) <= 1e-12 * Math.max(1, b * b, Math.abs(4 * a * k))) {
        const r = -b / (2 * a);
        const f1 = fmtRationalVal(r, formatNumFn, 10000);
        pages.push({ top: topPoly, label: 'x=', text: f1.text, html: f1.html, decText: f1.decText, val: r });
      } else if (disc > 0) {
        const s = Math.sqrt(disc);
        const rA = (-b + s) / (2 * a);
        const rB = (-b - s) / (2 * a);
        // Casio orders real quadratic roots x1 >= x2
        const [r1, r2] = rA >= rB ? [rA, rB] : [rB, rA];
        if (scaled) {
          let [ia, ib, ik] = scaled;
          if (ia < 0) { ia = -ia; ib = -ib; ik = -ik; }
          const id = ib * ib - 4 * ia * ik;
          if (id > 0) {
            const [outK, radR] = simplifySqrtInt(id);
            if (radR === 1) {
              const f1 = fmtRationalVal((-ib + outK) / (2 * ia), formatNumFn, 10000);
              const f2 = fmtRationalVal((-ib - outK) / (2 * ia), formatNumFn, 10000);
              pages.push({ top: topPoly, label: 'x₁=', text: f1.text, html: f1.html, decText: f1.decText, val: r1 });
              pages.push({ top: topPoly, label: 'x₂=', text: f2.text, html: f2.html, decText: f2.decText, val: r2 });
            } else {
              const den = 2 * ia;
              const numRe = -ib;
              const g = gcdInt(gcdInt(Math.abs(numRe), outK), den);
              const e1 = buildRadicalExpr(numRe / g, outK / g, radR, den / g, '+', false);
              const e2 = buildRadicalExpr(numRe / g, outK / g, radR, den / g, '−', false);
              pages.push({ top: topPoly, label: 'x₁=', text: e1.text, html: e1.html, decText: formatNumFn(r1), val: r1 });
              pages.push({ top: topPoly, label: 'x₂=', text: e2.text, html: e2.html, decText: formatNumFn(r2), val: r2 });
            }
          }
        }
        if (!pages.length) {
          const f1 = fmtRationalVal(r1, formatNumFn, 10000);
          const f2 = fmtRationalVal(r2, formatNumFn, 10000);
          pages.push({ top: topPoly, label: 'x₁=', text: f1.text, html: f1.html, decText: f1.decText, val: r1 });
          pages.push({ top: topPoly, label: 'x₂=', text: f2.text, html: f2.html, decText: f2.decText, val: r2 });
        }
      } else {
        const re = -b / (2 * a);
        const im = Math.sqrt(-disc) / Math.abs(2 * a);
        const d1 = fmtComplexDec(re, im, formatNumFn);
        const d2 = fmtComplexDec(re, -im, formatNumFn);
        if (scaled) {
          let [ia, ib, ik] = scaled;
          if (ia < 0) { ia = -ia; ib = -ib; ik = -ik; }
          const id = 4 * ia * ik - ib * ib;
          if (id > 0) {
            const [outK, radR] = simplifySqrtInt(id);
            const den = 2 * ia;
            const numRe = -ib;
            const g = gcdInt(gcdInt(Math.abs(numRe), outK), den);
            const e1 = buildRadicalExpr(numRe / g, outK / g, radR, den / g, '+', true);
            const e2 = buildRadicalExpr(numRe / g, outK / g, radR, den / g, '−', true);
            pages.push({ top: topPoly, label: 'x₁=', text: e1.text, html: e1.html, decText: d1 });
            pages.push({ top: topPoly, label: 'x₂=', text: e2.text, html: e2.html, decText: d2 });
          }
        }
        if (!pages.length) {
          pages.push({ top: topPoly, label: 'x₁=', text: d1, html: null, decText: d1 });
          pages.push({ top: topPoly, label: 'x₂=', text: d2, html: null, decText: d2 });
        }
      }

      // Quadratic extremum (GTNN / GTLN)
      const xv = -b / (2 * a);
      const yv = k - (b * b) / (4 * a);
      const extTitle = lang === 'en'
        ? (a > 0 ? 'Minimum y=ax²+bx+c' : 'Maximum y=ax²+bx+c')
        : (a > 0 ? 'GTNN y=ax²+bx+c' : 'GTLN y=ax²+bx+c');
      const fx = fmtRationalVal(xv, formatNumFn, 10000);
      const fy = fmtRationalVal(yv, formatNumFn, 10000);
      pages.push({ top: extTitle, label: 'x=', text: fx.text, html: fx.html, decText: fx.decText, val: xv });
      pages.push({ top: extTitle, label: 'y=', text: fy.text, html: fy.html, decText: fy.decText, val: yv });
      return pages;
    }

    // Degree 3, 4, 5 via CasioSolvers.solvePolynomial
    const S = getSolvers();
    const topMap = {
      3: 'ax³+bx²+cx+d=0',
      4: 'ax⁴+bx³+cx²+dx+e=0',
      5: 'ax⁵+bx⁴+cx³+dx²+ex+f=0'
    };
    const topP = topMap[deg] || `deg=${deg}`;
    const subDigits = ['₁', '₂', '₃', '₄', '₅'];
    const roots = S ? S.solvePolynomial(c).roots : [];
    const pages = roots.map((r, i) => {
      const lbl = `x${subDigits[i] || (i + 1)}=`;
      if (Math.abs(r.im) < 1e-7) {
        const fv = fmtRationalVal(r.re, formatNumFn, 10000);
        return { top: topP, label: lbl, text: fv.text, html: fv.html, decText: fv.decText, val: r.re };
      }
      const rt = fmtComplexDec(r.re, r.im, formatNumFn);
      return { top: topP, label: lbl, text: rt, html: null, decText: rt };
    });

    if (deg === 3 && includeCubicExtremum) {
      const [a3, b3, c3, d3] = c;
      const eval3 = (x) => ((a3 * x + b3) * x + c3) * x + d3;
      const dp = b3 * b3 - 3 * a3 * c3;
      if (dp > 1e-12) {
        const s = Math.sqrt(dp);
        const r1 = (-b3 - s) / (3 * a3);
        const r2 = (-b3 + s) / (3 * a3);
        const d2r1 = 6 * a3 * r1 + 2 * b3;
        const xMax = d2r1 < 0 ? r1 : r2;
        const xMin = d2r1 < 0 ? r2 : r1;
        const maxT = lang === 'en' ? 'Local Max' : 'Cực đại';
        const minT = lang === 'en' ? 'Local Min' : 'Cực tiểu';
        const fxM = fmtRationalVal(xMax, formatNumFn, 1000);
        const fyM = fmtRationalVal(eval3(xMax), formatNumFn, 1000);
        const fxm = fmtRationalVal(xMin, formatNumFn, 1000);
        const fym = fmtRationalVal(eval3(xMin), formatNumFn, 1000);
        pages.push({ top: maxT, label: 'x=', text: fxM.text, html: fxM.html, decText: fxM.decText, val: xMax });
        pages.push({ top: maxT, label: 'y=', text: fyM.text, html: fyM.html, decText: fyM.decText, val: eval3(xMax) });
        pages.push({ top: minT, label: 'x=', text: fxm.text, html: fxm.html, decText: fxm.decText, val: xMin });
        pages.push({ top: minT, label: 'y=', text: fym.text, html: fym.html, decText: fym.decText, val: eval3(xMin) });
      }
    }

    return pages.length ? pages : [{ msg: lang === 'en' ? 'No Solution' : 'Vô nghiệm' }];
  }

  function buildInequalityResult(rawCoeffs, op, lang = 'vi', formatNumFn = defaultFmtNum) {
    const c = rawCoeffs.map(Number);
    if (c.some(x => !Number.isFinite(x))) return { text: 'Math ERROR', html: null, decText: 'Math ERROR' };
    while (c.length > 1 && Math.abs(c[0]) < 1e-12) c.shift();

    const ALL_R = lang === 'en' ? 'All Real Numbers' : 'Mọi số thực';
    const NO_SOL = lang === 'en' ? 'No Solution' : 'Vô nghiệm';
    const ltSym = (op === '>' || op === '<') ? '<' : '≤';
    const gtSym = (op === '>' || op === '<') ? '>' : '≥';
    const strict = op === '>' || op === '<';
    const holds = (val) => op === '>' ? val > 1e-10 : op === '<' ? val < -1e-10 : (op === '≥' || op === '>=') ? val >= -1e-10 : val <= 1e-10;

    if (c.length === 1) {
      const txt = holds(c[0]) ? ALL_R : NO_SOL;
      return { text: txt, html: null, decText: txt };
    }

    // Exact quadratic inequality formatting (with radicals & stacked fractions!)
    if (c.length === 3) {
      const [a, b, k] = c;
      const disc = b * b - 4 * a * k;
      const scaled = scaleToIntegers([a, b, k], 1000);
      const makeRootFmt = (val, isSmaller) => {
        if (scaled && disc > 1e-12) {
          let [ia, ib, ik] = scaled;
          if (ia < 0) { ia = -ia; ib = -ib; ik = -ik; }
          const id = ib * ib - 4 * ia * ik;
          if (id > 0) {
            const [outK, radR] = simplifySqrtInt(id);
            if (radR > 1) {
              const den = 2 * ia;
              const numRe = -ib;
              const g = gcdInt(gcdInt(Math.abs(numRe), outK), den);
              const e = buildRadicalExpr(numRe / g, outK / g, radR, den / g, isSmaller ? '−' : '+', false);
              return { text: e.text, html: e.html, decText: formatNumFn(val) };
            }
          }
        }
        const fv = fmtRationalVal(val, formatNumFn, 10000);
        return { text: fv.text, html: fv.html || fv.text, decText: fv.decText };
      };

      if (disc < -1e-12 * Math.max(1, b * b, Math.abs(4 * a * k))) {
        const txt = holds(a) ? ALL_R : NO_SOL;
        return { text: txt, html: null, decText: txt };
      }

      if (Math.abs(disc) <= 1e-12 * Math.max(1, b * b, Math.abs(4 * a * k))) {
        const r0 = -b / (2 * a);
        const f0 = fmtRationalVal(r0, formatNumFn, 10000);
        const pos = holds(a);
        const atR = holds(0);
        if (pos && atR) return { text: ALL_R, html: null, decText: ALL_R };
        if (pos && !atR) return { text: `x ≠ ${f0.text}`, html: f0.html ? `x ≠ ${f0.html}` : null, decText: `x ≠ ${f0.decText}` };
        if (!pos && atR) return { text: `x = ${f0.text}`, html: f0.html ? `x = ${f0.html}` : null, decText: `x = ${f0.decText}` };
        return { text: NO_SOL, html: null, decText: NO_SOL };
      }

      // Two distinct real roots rLo < rHi
      const s = Math.sqrt(disc);
      const rA = (-b - s) / (2 * a);
      const rB = (-b + s) / (2 * a);
      const rLo = Math.min(rA, rB);
      const rHi = Math.max(rA, rB);
      const fLo = makeRootFmt(rLo, true);
      const fHi = makeRootFmt(rHi, false);
      const midOk = holds(a * ((rLo + rHi) / 2) ** 2 + b * ((rLo + rHi) / 2) + k);

      if (midOk) {
        return {
          text: `${fLo.text} ${ltSym} x ${ltSym} ${fHi.text}`,
          html: `<span class="ineq-expr">${fLo.html} ${ltSym} x ${ltSym} ${fHi.html}</span>`,
          decText: `${fLo.decText} ${ltSym} x ${ltSym} ${fHi.decText}`
        };
      }
      return {
        text: `x ${ltSym} ${fLo.text}, ${fHi.text} ${ltSym} x`,
        html: `<span class="ineq-expr">x ${ltSym} ${fLo.html}, ${fHi.html} ${ltSym} x</span>`,
        decText: `x ${ltSym} ${fLo.decText}, ${fHi.decText} ${ltSym} x`
      };
    }

    // Degree 1, 3, 4 via CasioSolvers.solveInequality
    const S = getSolvers();
    if (S) {
      const txt = S.solveInequality(c, op);
      const pretty = txt
        .replace(/∀x ∈ ℝ \(Mọi số thực\)/g, ALL_R)
        .replace(/∅ \(Vô nghiệm\)/g, NO_SOL)
        .replace(/-/g, '−');
      return { text: pretty, html: null, decText: pretty };
    }
    return { text: NO_SOL, html: null, decText: NO_SOL };
  }

  const CasioEqIneqUI = {
    RAD_SVG,
    advanceGridOnEnter,
    fmtRationalVal,
    buildSimResultPages,
    buildPolyResultPages,
    buildInequalityResult
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioEqIneqUI;
  if (root) root.CasioEqIneqUI = CasioEqIneqUI;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

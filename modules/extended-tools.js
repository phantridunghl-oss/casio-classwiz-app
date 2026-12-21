/* =============================================================================
   MODULE: CasioExtendedTools (9-Category Unit Converter, Categorized Scientific
   Constants, Adaptive Graphing Intersection Finder: Cross + Tangent + Asymptote Guard)
   ============================================================================= */
(function (root) {
  'use strict';

  /* 1. 9-CATEGORY UNIT CONVERTER */
  const UNIT_CATEGORIES = [
    {
      id: 'length', nameVi: 'Độ dài', nameEn: 'Length', base: 'm',
      units: [
        { k: 'mm', l: 'Milimét (mm)', f: 0.001 },
        { k: 'cm', l: 'Xentimét (cm)', f: 0.01 },
        { k: 'm', l: 'Mét (m)', f: 1 },
        { k: 'km', l: 'Kilômét (km)', f: 1000 },
        { k: 'in', l: 'Inch (in)', f: 0.0254 },
        { k: 'ft', l: 'Foot (ft)', f: 0.3048 },
        { k: 'yd', l: 'Yard (yd)', f: 0.9144 },
        { k: 'mi', l: 'Dặm (mi)', f: 1609.344 },
        { k: 'nmi', l: 'Hải lý (nmi)', f: 1852 }
      ]
    },
    {
      id: 'area', nameVi: 'Diện tích', nameEn: 'Area', base: 'm2',
      units: [
        { k: 'cm2', l: 'cm²', f: 1e-4 },
        { k: 'm2', l: 'm²', f: 1 },
        { k: 'a', l: 'Are (a)', f: 100 },
        { k: 'ha', l: 'Hecta (ha)', f: 10000 },
        { k: 'km2', l: 'km²', f: 1e6 },
        { k: 'ft2', l: 'ft²', f: 0.09290304 },
        { k: 'acre', l: 'Acre', f: 4046.8564224 }
      ]
    },
    {
      id: 'volume', nameVi: 'Thể tích', nameEn: 'Volume', base: 'L',
      units: [
        { k: 'mL', l: 'Mililít (mL / cm³)', f: 0.001 },
        { k: 'L', l: 'Lít (L / dm³)', f: 1 },
        { k: 'm3', l: 'Mét khối (m³)', f: 1000 },
        { k: 'galUS', l: 'Gallon Mỹ (gal)', f: 3.785411784 },
        { k: 'floz', l: 'Fluid oz Mỹ', f: 0.0295735295625 }
      ]
    },
    {
      id: 'mass', nameVi: 'Khối lượng', nameEn: 'Mass', base: 'kg',
      units: [
        { k: 'mg', l: 'Miligam (mg)', f: 1e-6 },
        { k: 'g', l: 'Gam (g)', f: 0.001 },
        { k: 'kg', l: 'Kilôgam (kg)', f: 1 },
        { k: 't', l: 'Tấn (t)', f: 1000 },
        { k: 'oz', l: 'Ounce (oz)', f: 0.028349523125 },
        { k: 'lb', l: 'Pound (lb)', f: 0.45359237 }
      ]
    },
    {
      id: 'time', nameVi: 'Thời gian', nameEn: 'Time', base: 's',
      units: [
        { k: 'ms', l: 'Mili giây (ms)', f: 0.001 },
        { k: 's', l: 'Giây (s)', f: 1 },
        { k: 'min', l: 'Phút (min)', f: 60 },
        { k: 'h', l: 'Giờ (h)', f: 3600 },
        { k: 'd', l: 'Ngày (d)', f: 86400 },
        { k: 'wk', l: 'Tuần (wk)', f: 604800 },
        { k: 'yr', l: 'Năm (365 ngày)', f: 31536000 }
      ]
    },
    {
      id: 'speed', nameVi: 'Vận tốc', nameEn: 'Speed', base: 'm/s',
      units: [
        { k: 'm/s', l: 'm/s', f: 1 },
        { k: 'km/h', l: 'km/h', f: 1 / 3.6 },
        { k: 'mph', l: 'mph (dặm/giờ)', f: 0.44704 },
        { k: 'kn', l: 'Hải lý/giờ (knot)', f: 1852 / 3600 },
        { k: 'mach', l: 'Mach (20°C)', f: 343 }
      ]
    },
    {
      id: 'temp', nameVi: 'Nhiệt độ', nameEn: 'Temperature', base: 'C', isTemp: true,
      units: [
        { k: 'C', l: 'Độ C (°C)' },
        { k: 'F', l: 'Độ F (°F)' },
        { k: 'K', l: 'Kelvin (K)' }
      ]
    },
    {
      id: 'pressure', nameVi: 'Áp suất', nameEn: 'Pressure', base: 'Pa',
      units: [
        { k: 'Pa', l: 'Pascal (Pa)', f: 1 },
        { k: 'kPa', l: 'Kilopascal (kPa)', f: 1000 },
        { k: 'bar', l: 'Bar', f: 1e5 },
        { k: 'atm', l: 'Atmosphere (atm)', f: 101325 },
        { k: 'mmHg', l: 'mmHg (Torr)', f: 133.3223684 },
        { k: 'psi', l: 'psi (lbf/in²)', f: 6894.757293 }
      ]
    },
    {
      id: 'energy', nameVi: 'Năng lượng', nameEn: 'Energy', base: 'J',
      units: [
        { k: 'J', l: 'Joule (J)', f: 1 },
        { k: 'kJ', l: 'Kilojoule (kJ)', f: 1000 },
        { k: 'cal', l: 'Calo (cal)', f: 4.184 },
        { k: 'kcal', l: 'Kilocalo (kcal)', f: 4184 },
        { k: 'Wh', l: 'Watt-giờ (Wh)', f: 3600 },
        { k: 'kWh', l: 'kWh (số điện)', f: 3.6e6 },
        { k: 'eV', l: 'Electron-volt (eV)', f: 1.602176634e-19 }
      ]
    }
  ];

  function parseUnitValueStrict(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    const s = String(raw ?? '').trim().replace(/−/g, '-');
    if (!s || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function convertUnit(catId, value, fromKey, toKey) {
    const val = parseUnitValueStrict(value);
    if (!Number.isFinite(val)) return NaN;
    const cat = UNIT_CATEGORIES.find(c => c.id === catId);
    if (!cat) return NaN;
    let out = NaN;
    if (cat.isTemp) {
      let c = val;
      if (fromKey === 'F') c = (val - 32) * 5 / 9;
      else if (fromKey === 'K') c = val - 273.15;
      if (toKey === 'C') out = c;
      else if (toKey === 'F') out = c * 9 / 5 + 32;
      else if (toKey === 'K') out = c + 273.15;
    } else {
      const uFrom = cat.units.find(u => u.k === fromKey);
      const uTo = cat.units.find(u => u.k === toKey);
      if (!uFrom || !uTo) return NaN;
      if (fromKey === toKey) out = val;
      else out = val * (uFrom.f / uTo.f);
    }
    return Number.isFinite(out) ? out : NaN;
  }

  /* 2. SCIENTIFIC CONSTANTS (CODATA 2018/2022) */
  const SCI_CONSTANTS = [
    { cat: 'Phổ quát', sym: 'c', name: 'Tốc độ ánh sáng trong chân không', val: '299792458', unit: 'm/s' },
    { cat: 'Phổ quát', sym: 'G', name: 'Hằng số hấp dẫn Newton', val: '6.67430e-11', unit: 'm³/(kg·s²)' },
    { cat: 'Phổ quát', sym: 'h', name: 'Hằng số Planck', val: '6.62607015e-34', unit: 'J·s' },
    { cat: 'Phổ quát', sym: 'ħ', name: 'Hằng số Planck rút gọn (h/2π)', val: '1.054571817e-34', unit: 'J·s' },
    { cat: 'Điện từ', sym: 'e', name: 'Điện tích nguyên tố', val: '1.602176634e-19', unit: 'C' },
    { cat: 'Điện từ', sym: 'ε₀', name: 'Hằng số điện môi chân không', val: '8.8541878128e-12', unit: 'F/m' },
    { cat: 'Điện từ', sym: 'μ₀', name: 'Độ từ thẩm chân không', val: '1.25663706212e-6', unit: 'N/A²' },
    { cat: 'Điện từ', sym: 'kₑ', name: 'Hằng số Coulomb (1/4πε₀)', val: '8.9875517923e9', unit: 'N·m²/C²' },
    { cat: 'Nguyên tử', sym: 'mₑ', name: 'Khối lượng nghỉ electron', val: '9.1093837015e-31', unit: 'kg' },
    { cat: 'Nguyên tử', sym: 'mₚ', name: 'Khối lượng nghỉ proton', val: '1.67262192369e-27', unit: 'kg' },
    { cat: 'Nguyên tử', sym: 'mₙ', name: 'Khối lượng nghỉ neutron', val: '1.67492749804e-27', unit: 'kg' },
    { cat: 'Nguyên tử', sym: 'u', name: 'Đơn vị khối lượng nguyên tử (amu)', val: '1.66053906660e-27', unit: 'kg' },
    { cat: 'Nguyên tử', sym: 'R∞', name: 'Hằng số Rydberg', val: '10973731.568160', unit: 'm⁻¹' },
    { cat: 'Nguyên tử', sym: 'a₀', name: 'Bán kính Bohr', val: '5.29177210903e-11', unit: 'm' },
    { cat: 'Hóa lý', sym: 'Nₐ', name: 'Hằng số Avogadro', val: '6.02214076e23', unit: 'mol⁻¹' },
    { cat: 'Hóa lý', sym: 'R', name: 'Hằng số khí lý tưởng', val: '8.314462618', unit: 'J/(mol·K)' },
    { cat: 'Hóa lý', sym: 'kB', name: 'Hằng số Boltzmann', val: '1.380649e-23', unit: 'J/K' },
    { cat: 'Hóa lý', sym: 'F', name: 'Hằng số Faraday', val: '96485.33212', unit: 'C/mol' },
    { cat: 'Hóa lý', sym: 'σ', name: 'Hằng số Stefan-Boltzmann', val: '5.670374419e-8', unit: 'W/(m²·K⁴)' },
    { cat: 'Hóa lý', sym: 'Vₘ', name: 'Thể tích mol khí lý tưởng (STP)', val: '22.41396954', unit: 'L/mol' },
    { cat: 'Tiêu chuẩn', sym: 'g', name: 'Gia tốc trọng trường tiêu chuẩn', val: '9.80665', unit: 'm/s²' },
    { cat: 'Tiêu chuẩn', sym: 'atm', name: 'Áp suất khí quyển tiêu chuẩn', val: '101325', unit: 'Pa' }
  ];

  /* 3. ADAPTIVE GRAPHING INTERSECTION FINDER (CROSS + TANGENT + ASYMPTOTE GUARD) */
  function findIntersections(fFn, gFn, xMin, xMax, samples = 500) {
    const out = [];
    out.asymptoteSkipped = 0;
    if (!(xMax > xMin) || !Number.isFinite(xMin) || !Number.isFinite(xMax)) return out;

    const evalPair = (x) => {
      try {
        const y1 = fFn(x), y2 = gFn(x);
        if (!Number.isFinite(y1) || !Number.isFinite(y2)) return { ok: false, h: NaN, y1: NaN, y2: NaN };
        return { ok: true, h: y1 - y2, y1, y2 };
      } catch (_) {
        return { ok: false, h: NaN, y1: NaN, y2: NaN };
      }
    };

    const verifyContinuousRoot = (xr, tol) => {
      const p = evalPair(xr);
      if (!p.ok) return null;
      const scale = Math.max(1, Math.abs(p.y1), Math.abs(p.y2));
      if (Math.abs(p.h) > tol * scale) return null;
      // Reject vertical asymptotes / jump discontinuities by checking tiny neighbors
      const eps = Math.max(1e-6, (xMax - xMin) * 1e-6);
      const pl = evalPair(xr - eps), pr = evalPair(xr + eps);
      if (!pl.ok || !pr.ok) return null;
      const jump = Math.max(Math.abs(pl.h - p.h), Math.abs(pr.h - p.h));
      if (jump > Math.max(0.5, scale * 0.5)) {
        out.asymptoteSkipped++;
        return null;
      }
      return p;
    };

    // Golden-section search for local minimum of |h(x)| on [a, b] (tangent / even-multiplicity roots)
    const refineMinAbs = (a, b) => {
      const phi = (Math.sqrt(5) - 1) / 2;
      let lo = a, hi = b;
      let c = hi - phi * (hi - lo), d = lo + phi * (hi - lo);
      let hc = Math.abs(evalPair(c).h), hd = Math.abs(evalPair(d).h);
      for (let it = 0; it < 42; it++) {
        if (!Number.isFinite(hc) || !Number.isFinite(hd)) return NaN;
        if (hc < hd) {
          hi = d; d = c; hd = hc;
          c = hi - phi * (hi - lo); hc = Math.abs(evalPair(c).h);
        } else {
          lo = c; c = d; hc = hd;
          d = lo + phi * (hi - lo); hd = Math.abs(evalPair(d).h);
        }
      }
      return (lo + hi) / 2;
    };

    const dx = (xMax - xMin) / samples;
    const xs = new Array(samples + 1);
    const ps = new Array(samples + 1);
    for (let i = 0; i <= samples; i++) {
      xs[i] = xMin + i * dx;
      ps[i] = evalPair(xs[i]);
    }

    const candidates = [];

    for (let i = 0; i <= samples; i++) {
      const cur = ps[i];
      // Exact hit on grid point
      if (cur.ok && Math.abs(cur.h) < 1e-9) {
        const prev = i > 0 ? ps[i - 1] : null;
        const next = i < samples ? ps[i + 1] : null;
        const sameSign = prev && next && prev.ok && next.ok && (prev.h * next.h > 0);
        candidates.push({ x: xs[i], type: sameSign ? 'tangent' : 'cross' });
      }
      // 1) Sign-change bracketing (cutting intersection)
      if (i > 0 && ps[i - 1].ok && cur.ok && ps[i - 1].h * cur.h < 0) {
        let lo = xs[i - 1], hi = xs[i], hLo = ps[i - 1].h;
        for (let it = 0; it < 44; it++) {
          const mid = (lo + hi) / 2;
          const pm = evalPair(mid);
          if (!pm.ok) break;
          if (Math.abs(pm.h) < 1e-12) { lo = hi = mid; break; }
          if (hLo * pm.h <= 0) hi = mid;
          else { lo = mid; hLo = pm.h; }
        }
        const xr = (lo + hi) / 2;
        if (verifyContinuousRoot(xr, 1e-4)) {
          candidates.push({ x: xr, type: 'cross' });
        }
      }
      // 2) Local minimum of |h(x)| (tangent / even-multiplicity intersection)
      if (i > 0 && i < samples && ps[i - 1].ok && cur.ok && ps[i + 1].ok) {
        const a0 = Math.abs(ps[i - 1].h), a1 = Math.abs(cur.h), a2 = Math.abs(ps[i + 1].h);
        if (a1 <= a0 && a1 <= a2 && ps[i - 1].h * ps[i + 1].h >= 0) {
          const xStar = refineMinAbs(xs[i - 1], xs[i + 1]);
          if (Number.isFinite(xStar) && verifyContinuousRoot(xStar, 1e-4)) {
            candidates.push({ x: xStar, type: 'tangent' });
          }
        }
      }
    }

    candidates.sort((a, b) => a.x - b.x);
    for (const c of candidates) {
      const last = out[out.length - 1];
      if (!last || Math.abs(c.x - last.x) > Math.max(1e-4, dx * 0.75)) {
        const p = verifyContinuousRoot(c.x, 1e-4);
        if (!p) continue;
        const cx = Math.abs(c.x) < 1e-8 ? 0 : Number(c.x.toPrecision(7));
        const cy = Math.abs(p.y1) < 1e-8 ? 0 : Number(p.y1.toPrecision(7));
        out.push({ x: cx, y: cy, type: c.type });
      }
    }
    return out;
  }

  const CasioExtendedTools = {
    UNIT_CATEGORIES,
    parseUnitValueStrict,
    convertUnit,
    SCI_CONSTANTS,
    findIntersections
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioExtendedTools;
  if (root) root.CasioExtendedTools = CasioExtendedTools;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

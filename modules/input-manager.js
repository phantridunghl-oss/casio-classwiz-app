/* =============================================================================
   MODULE: CasioInputManager (Unified Casio Hardware Keypad Input Manager)
   Routes Casio keys (0-9, ops, SHIFT, ALPHA, DEL, AC, LEFT/RIGHT/UP/DOWN, EXE)
   into the active input field across ALL apps without triggering mobile keyboard.
   ============================================================================= */
(function (root) {
  'use strict';

  const ALPHA_MAP = {
    TOOLS: '=', SQ: 'A', LOGB: 'B', LN: 'C', NEG: 'A', DMS: 'B', INV: 'C', HYP: 'C',
    SIN: 'D', COS: 'E', TAN: 'F', RPAREN: 'x', FORMAT: 'y', MPLUS: 'M',
    FRAC: '÷R', INT: ':', ENG: 'i', VAR: 'prod(', EXP: 'e', MUL: 'gcd(', DIV: 'lcm(',
    ADD: 'SUM(', SUB: 'AVG(', LPAREN: 'MIN(', ANS: 'MAX('
  };

  const SHIFT_MAP = {
    SQRT: 'cbrt(', POW: 'nroot(', SQ: '^3', LOGB: '10^(', LOG10: '10^(', LN: 'e^(',
    SIN: 'asin(', COS: 'acos(', TAN: 'atan(', INT: 'ddx(', VAR: 'sum(', SUM: 'prod(',
    NEG: 'log(', LPAREN: 'abs(', RPAREN: ',', PI: 'e', INV: '!', RECDEC: '÷R', ENG: '∠',
    MUL: 'P', DIV: 'C', ADD: 'pol(', SUB: 'rec(', EXP: 'π', ANS: '%', '0': 'round(',
    COMMA: ','
  };

  const PRIMARY_MAP = {
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
    '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
    DOT: '.', ADD: '+', SUB: '-', MUL: '*', DIV: '/', FRAC: '/',
    LPAREN: '(', RPAREN: ')', VAR: 'x', SQ: '^2', POW: '^',
    SQRT: 'sqrt(', LN: 'ln(', LOGB: 'logb(', LOG10: 'log(',
    SIN: 'sin(', COS: 'cos(', TAN: 'tan(', NEG: '-',
    DMS: '°', PI: 'π', INV: '^(-1)', EXP: '*10^', ANS: 'Ans',
    COMMA: ',', EQ: '=', COLON: ':',
    // Direct letters for mini-keypad / formula entry
    A: 'A', B: 'B', C: 'C', D: 'D', E: 'E', F: 'F', X: 'x', Y: 'y'
  };

  const HEX_KEYS = {
    NEG: 'A', DMS: 'B', INV: 'C', HYP: 'C', SIN: 'D', COS: 'E', TAN: 'F',
    SQ: 'A', LOGB: 'B', LN: 'C', A: 'A', B: 'B', C: 'C', D: 'D', E: 'E', F: 'F'
  };

  function resolveKeyText(key, { shift = false, alpha = false, baseFrom = null } = {}) {
    // Base-N strict digit/hex filter
    if (baseFrom !== null) {
      let ch = null;
      if (baseFrom === 16 && (HEX_KEYS[key] || (alpha && ALPHA_MAP[key] && /^[A-F]$/.test(ALPHA_MAP[key])))) {
        ch = HEX_KEYS[key] || ALPHA_MAP[key];
      } else if (/^[0-9]$/.test(key)) {
        ch = key;
      } else if (key === 'NEG' || key === 'SUB') {
        ch = '-';
      }
      if (!ch) return { text: null, valid: false, reason: null };
      if (ch === '-') return { text: '-', valid: true };
      const validSet = baseFrom === 2 ? /^[01]$/ : baseFrom === 8 ? /^[0-7]$/ : baseFrom === 10 ? /^[0-9]$/ : /^[0-9A-F]$/;
      if (!validSet.test(ch)) {
        return { text: null, valid: false, reason: `Hệ cơ số ${baseFrom} không chấp nhận ký tự "${ch}"` };
      }
      return { text: ch, valid: true };
    }

    if (alpha && ALPHA_MAP[key]) return { text: ALPHA_MAP[key], valid: true };
    if (shift && SHIFT_MAP[key]) return { text: SHIFT_MAP[key], valid: true };
    if (PRIMARY_MAP[key]) return { text: PRIMARY_MAP[key], valid: true };
    return { text: null, valid: false };
  }

  function applyInsert(cur, caret, txt) {
    const s = String(cur ?? '');
    const pos = Math.max(0, Math.min(s.length, typeof caret === 'number' ? caret : s.length));
    const next = s.slice(0, pos) + txt + s.slice(pos);
    return { value: next, caret: pos + txt.length };
  }

  function applyDelete(cur, caret) {
    const s = String(cur ?? '');
    const pos = Math.max(0, Math.min(s.length, typeof caret === 'number' ? caret : s.length));
    if (pos === 0) return { value: s, caret: 0 };
    return { value: s.slice(0, pos - 1) + s.slice(pos), caret: pos - 1 };
  }

  // Compute next field index for 2D grid navigation (Matrix, Spreadsheet, Table, etc.)
  function computeGridMove(idx, total, cols, dir) {
    if (total <= 1) return 0;
    if (dir === 'NEXT') return (idx + 1) % total;
    if (dir === 'PREV') return (idx + total - 1) % total;
    if (dir === 'DOWN') return (idx + cols < total) ? idx + cols : idx % cols;
    if (dir === 'UP') {
      if (idx - cols >= 0) return idx - cols;
      const col = idx % cols;
      let last = col;
      while (last + cols < total) last += cols;
      return last;
    }
    return idx;
  }

  // Create controller bound to state & callbacks
  function createTracker() {
    return {
      overlayKey: '',
      activeIdx: 0,
      caret: 0,
      fresh: true,
      extTab: '',
      extIdx: 0,
      extCaret: 0,
      extFresh: false
    };
  }

  const CasioInputManager = {
    ALPHA_MAP,
    SHIFT_MAP,
    PRIMARY_MAP,
    HEX_KEYS,
    resolveKeyText,
    applyInsert,
    applyDelete,
    computeGridMove,
    createTracker
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioInputManager;
  if (root) root.CasioInputManager = CasioInputManager;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

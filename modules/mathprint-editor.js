/* =============================================================================
   MODULE: CasioMathPrintEditor (2D MathPrint Templates, Cursor Navigation,
   Smart Delete, Auto-Sizing Parens Detection & Error Diagnosis / Goto)
   Works in both Browser (globalThis.CasioMathPrintEditor) and Node.js
   ============================================================================= */
(function (root) {
  'use strict';

  const TEMPLATE_FUNCS = ['sqrt', 'cbrt', 'nroot', 'logb', 'int', 'ddx', 'sum', 'prod', 'abs'];
  const ATOMIC_TOKENS = [
    'PreAns', 'Ans', '÷R', '^(',
    'asinh(', 'acosh(', 'atanh(', 'sinh(', 'cosh(', 'tanh(',
    'asin(', 'acos(', 'atan(', 'sin(', 'cos(', 'tan(',
    'nroot(', 'cbrt(', 'sqrt(', 'logb(', 'log(', 'ln(', 'abs(',
    'GCD(', 'LCM(', 'gcd(', 'lcm(', 'pol(', 'rec(', 'int(', 'ddx(', 'sum(', 'prod(',
    'arg(', 'conj(', 'round(', 'ranint(', 'ran(', 'intp(', 'intg(', 'AtWt('
  ];

  function findMatchParen(str, openIdx) {
    if (str[openIdx] !== '(') return -1;
    let d = 0;
    for (let i = openIdx; i < str.length; i++) {
      if (str[i] === '(') d++;
      else if (str[i] === ')') {
        d--;
        if (d === 0) return i;
      }
    }
    return -1;
  }

  function findMatchingOpen(str, closeIdx) {
    if (str[closeIdx] !== ')') return -1;
    let d = 0;
    for (let i = closeIdx; i >= 0; i--) {
      if (str[i] === ')') d++;
      else if (str[i] === '(') {
        d--;
        if (d === 0) return i;
      }
    }
    return -1;
  }

  function splitSlotRanges(str, startIdx, endIdx) {
    const slots = [];
    let d = 0;
    let segStart = startIdx;
    for (let i = startIdx; i < endIdx; i++) {
      const ch = str[i];
      if (ch === '(' || ch === '[') d++;
      else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
      else if (ch === ',' && d === 0) {
        slots.push({ start: segStart, end: i });
        segStart = i + 1;
      }
    }
    slots.push({ start: segStart, end: endIdx });
    return slots;
  }

  function findTemplates(rawExpr) {
    const s = String(rawExpr || '');
    const out = [];
    const fnRe = new RegExp(`^(${TEMPLATE_FUNCS.join('|')})\\(`);
    const SLOT_NAMES = {
      sqrt: ['body'],
      cbrt: ['body'],
      nroot: ['idx', 'body'],
      logb: ['base', 'arg'],
      int: ['body', 'lo', 'hi'],
      ddx: ['body', 'pt'],
      sum: ['body', 'lo', 'hi'],
      prod: ['body', 'lo', 'hi'],
      abs: ['body']
    };

    for (let i = 0; i < s.length; i++) {
      // 1) Function templates: sqrt(, cbrt(, nroot(, logb(, int(, ddx(, sum(, prod(
      const m = s.slice(i).match(fnRe);
      if (m) {
        const prev = i > 0 ? s[i - 1] : '';
        if (!/[a-zA-Z_]/.test(prev)) {
          const kind = m[1];
          const openIdx = i + kind.length;
          const closeIdx = findMatchParen(s, openIdx);
          if (closeIdx !== -1) {
            const rawSlots = splitSlotRanges(s, openIdx + 1, closeIdx);
            const names = SLOT_NAMES[kind] || ['body'];
            const slots = rawSlots.map((sl, idx) => ({
              name: names[idx] || `arg${idx}`,
              start: sl.start,
              end: sl.end
            }));
            out.push({ kind, start: i, openIdx, closeIdx, end: closeIdx + 1, slots });
          }
        }
      }

      // 2) Power template: ^(exp)
      if (s[i] === '^' && s[i + 1] === '(') {
        const openIdx = i + 1;
        const closeIdx = findMatchParen(s, openIdx);
        if (closeIdx !== -1) {
          out.push({
            kind: 'pow',
            start: i,
            openIdx,
            closeIdx,
            end: closeIdx + 1,
            slots: [{ name: 'exp', start: openIdx + 1, end: closeIdx }]
          });
        }
      }

      // 3) Stacked fraction template: (num)/(den)
      if (s[i] === '(') {
        const prev = i > 0 ? s[i - 1] : '';
        // Skip function call parens like sin(x)/(2)
        if (!/[a-zA-Z_\^]/.test(prev)) {
          const closeN = findMatchParen(s, i);
          if (closeN !== -1 && s[closeN + 1] === '/' && s[closeN + 2] === '(') {
            const openD = closeN + 2;
            const closeD = findMatchParen(s, openD);
            if (closeD !== -1) {
              out.push({
                kind: 'frac',
                start: i,
                openIdx: i,
                slashIdx: closeN + 1,
                closeN,
                openD,
                closeIdx: closeD,
                end: closeD + 1,
                slots: [
                  { name: 'num', start: i + 1, end: closeN },
                  { name: 'den', start: openD + 1, end: closeD }
                ]
              });
            }
          }
        }
      }
    }

    // Sort outer-to-inner; shorter span wins when searching innermost
    out.sort((a, b) => (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)));
    return out;
  }

  function findEnclosingTemplates(expr, cursor) {
    const all = findTemplates(expr);
    const enc = [];
    for (const tpl of all) {
      if (tpl.kind === 'frac') {
        const inNum = cursor >= tpl.slots[0].start && cursor <= tpl.slots[0].end;
        const inDen = cursor >= tpl.slots[1].start && cursor <= tpl.slots[1].end;
        if (inNum || inDen) enc.push({ tpl, slotIdx: inNum ? 0 : 1 });
      } else {
        for (let si = 0; si < tpl.slots.length; si++) {
          const sl = tpl.slots[si];
          if (cursor >= sl.start && cursor <= sl.end) {
            enc.push({ tpl, slotIdx: si });
            break;
          }
        }
      }
    }
    // Innermost first (smallest span)
    enc.sort((a, b) => (a.tpl.end - a.tpl.start) - (b.tpl.end - b.tpl.start));
    return enc;
  }

  function insertTemplate(rawExpr, rawCursor, kind) {
    const expr = String(rawExpr || '');
    const cursor = Math.max(0, Math.min(expr.length, typeof rawCursor === 'number' ? rawCursor : expr.length));
    const before = expr.slice(0, cursor);
    const after = expr.slice(cursor);

    if (kind === 'FRAC') {
      // Check balanced (...) group immediately before cursor (excluding fn(...))
      if (before.endsWith(')')) {
        const openIdx = findMatchingOpen(before, before.length - 1);
        if (openIdx !== -1) {
          let startGrp = openIdx;
          const fnPrefix = before.slice(0, openIdx).match(/([a-zA-Z_]+)$/);
          if (fnPrefix) startGrp = openIdx - fnPrefix[1].length;
          const num = before.slice(startGrp);
          const head = before.slice(0, startGrp);
          const next = `${head}(${num})/()${after}`;
          return { expr: next, cursor: head.length + num.length + 4 };
        }
      }
      const mBefore = before.match(/([0-9a-zA-Zπe.]+)$/);
      const mAfter = after.match(/^([0-9a-zA-Zπe.]+)/);
      if (mBefore) {
        const num = mBefore[1];
        const head = before.slice(0, -num.length);
        const next = `${head}(${num})/()${after}`;
        return { expr: next, cursor: head.length + num.length + 4 };
      }
      if (mAfter) {
        const den = mAfter[1];
        const tail = after.slice(den.length);
        const next = `${before}()/(${den})${tail}`;
        return { expr: next, cursor: before.length + 1 };
      }
      return { expr: `${before}()/()${after}`, cursor: before.length + 1 };
    }

    if (kind === 'MIXED_FRAC') {
      const mBefore = before.match(/([0-9a-zA-Zπe.]+)$/);
      const mAfter = after.match(/^([0-9a-zA-Zπe.]+)/);
      if (mBefore) {
        return { expr: `${before}+()/()${after}`, cursor: before.length + 2 };
      }
      if (mAfter) {
        const den = mAfter[1];
        const tail = after.slice(den.length);
        return { expr: `${before}()/(${den})${tail}`, cursor: before.length + 1 };
      }
      return { expr: `${before}()+()/()${after}`, cursor: before.length + 1 };
    }

    const MAP = {
      SQRT: ['sqrt()', 5],
      CBRT: ['cbrt()', 5],
      NROOT: ['nroot(,)', 6],
      POW: ['^()', 2],
      LOGB: ['logb(,)', 5],
      INT: ['int(,,)', 4],
      DDX: ['ddx(,)', 4],
      SUM: ['sum(,,)', 4],
      PROD: ['prod(,,)', 5],
      POW10: ['10^()', 4],
      EXPE: ['e^()', 3],
      ABS: ['abs()', 4]
    };

    if (MAP[kind]) {
      const [tpl, offset] = MAP[kind];
      return { expr: `${before}${tpl}${after}`, cursor: before.length + offset };
    }
    return { expr, cursor };
  }

  function matchAtomicLeft(expr, cursor) {
    const before = expr.slice(0, cursor);
    for (const tok of ATOMIC_TOKENS) {
      if (before.endsWith(tok)) return tok.length;
    }
    return 0;
  }

  function matchAtomicRight(expr, cursor) {
    const after = expr.slice(cursor);
    for (const tok of ATOMIC_TOKENS) {
      if (after.startsWith(tok)) return tok.length;
    }
    return 0;
  }

  function moveCursor(rawExpr, rawCursor, dir) {
    const expr = String(rawExpr || '');
    const len = expr.length;
    const cursor = Math.max(0, Math.min(len, typeof rawCursor === 'number' ? rawCursor : len));

    if (dir === 'LEFT') {
      if (len === 0) return { handled: true, cursor: 0 };
      if (cursor === 0) return { handled: true, cursor: len };
      // Jump across ')/(' from start of denominator to end of numerator
      if (cursor >= 3 && expr.slice(cursor - 3, cursor) === ')/(') {
        return { handled: true, cursor: cursor - 3 };
      }
      // Step over atomic multi-char token
      const tokLen = matchAtomicLeft(expr, cursor);
      if (tokLen > 0) return { handled: true, cursor: cursor - tokLen };
      return { handled: true, cursor: cursor - 1 };
    }

    if (dir === 'RIGHT') {
      if (len === 0) return { handled: true, cursor: 0 };
      if (cursor >= len) return { handled: true, cursor: 0 };
      // Jump across ')/(' from end of numerator to start of denominator
      if (expr.slice(cursor, cursor + 3) === ')/(') {
        return { handled: true, cursor: cursor + 3 };
      }
      // Step over atomic multi-char token
      const tokLen = matchAtomicRight(expr, cursor);
      if (tokLen > 0) return { handled: true, cursor: cursor + tokLen };
      return { handled: true, cursor: cursor + 1 };
    }

    if (dir === 'UP' || dir === 'DOWN') {
      const enc = findEnclosingTemplates(expr, cursor);
      for (const { tpl, slotIdx } of enc) {
        const curSlot = tpl.slots[slotIdx];
        const rel = cursor - curSlot.start;
        const jumpTo = (targetSlotIdx) => {
          const ts = tpl.slots[targetSlotIdx];
          if (!ts) return null;
          return { handled: true, cursor: ts.start + Math.min(rel, ts.end - ts.start) };
        };

        if (tpl.kind === 'frac') {
          if (dir === 'DOWN' && slotIdx === 0) return jumpTo(1);
          if (dir === 'UP' && slotIdx === 1) return jumpTo(0);
        } else if (tpl.kind === 'int' || tpl.kind === 'sum' || tpl.kind === 'prod') {
          if (dir === 'UP' && (slotIdx === 0 || slotIdx === 1)) return jumpTo(2);
          if (dir === 'DOWN' && (slotIdx === 0 || slotIdx === 2)) return jumpTo(1);
        } else if (tpl.kind === 'pow') {
          if (dir === 'DOWN' && slotIdx === 0) return { handled: true, cursor: tpl.end };
        } else if (tpl.kind === 'logb') {
          if (dir === 'UP' && slotIdx === 0) return jumpTo(1);
          if (dir === 'DOWN' && slotIdx === 1) return jumpTo(0);
        } else if (tpl.kind === 'nroot') {
          if (dir === 'DOWN' && slotIdx === 0) return jumpTo(1);
          if (dir === 'UP' && slotIdx === 1) return jumpTo(0);
        } else if (tpl.kind === 'ddx') {
          if (dir === 'DOWN' && slotIdx === 0) return jumpTo(1);
          if (dir === 'UP' && slotIdx === 1) return jumpTo(0);
        }
      }
      return { handled: false, cursor };
    }

    return { handled: false, cursor };
  }

  function deleteAtCursor(rawExpr, rawCursor) {
    const expr = String(rawExpr || '');
    const cursor = Math.max(0, Math.min(expr.length, typeof rawCursor === 'number' ? rawCursor : expr.length));
    if (cursor === 0) return { expr, cursor: 0 };

    const before = expr.slice(0, cursor);
    const after = expr.slice(cursor);

    // 1) Cursor right at start of denominator in (num)/(den)
    if (before.endsWith(')/(')) {
      const closeN = cursor - 3;
      const openN = findMatchingOpen(expr, closeN);
      const closeD = findMatchParen(expr, cursor - 1);
      if (openN !== -1 && closeD !== -1) {
        const numText = expr.slice(openN + 1, closeN);
        const denText = expr.slice(cursor, closeD);
        if (!numText && !denText) {
          return { expr: expr.slice(0, openN) + expr.slice(closeD + 1), cursor: openN };
        }
        if (!denText) {
          return { expr: expr.slice(0, openN) + numText + expr.slice(closeD + 1), cursor: openN + numText.length };
        }
        // Jump into end of numerator instead of breaking ')/('
        return { expr, cursor: closeN };
      }
    }

    // 2) Cursor right after ',' inside a multi-slot template -> jump left into previous slot
    if (before.endsWith(',')) {
      const enc = findEnclosingTemplates(expr, cursor);
      if (enc.length) {
        const { tpl, slotIdx } = enc[0];
        if (slotIdx > 0 && tpl.slots[slotIdx].start === cursor) {
          return { expr, cursor: cursor - 1 };
        }
      }
    }

    // 3) Cursor right after opening template/function prefix: 'fn(' or '^('
    const mOpen = before.match(/(?:\^|[a-zA-Z_]+)\($/);
    if (mOpen) {
      const rmLen = mOpen[0].length;
      const openIdx = cursor - 1;
      const closeIdx = findMatchParen(expr, openIdx);
      if (closeIdx !== -1) {
        const inner = expr.slice(openIdx + 1, closeIdx);
        const isAllEmptySlots = /^,*$/.test(inner);
        const head = before.slice(0, before.length - rmLen);
        const tailAfterClose = expr.slice(closeIdx + 1);
        if (isAllEmptySlots) {
          return { expr: head + tailAfterClose, cursor: head.length };
        }
        // Non-empty single-slot wrapper (e.g. sqrt(x) or ^(2)) -> unwrap cleanly
        if (!inner.includes(',')) {
          return { expr: head + inner + tailAfterClose, cursor: head.length };
        }
        // Non-empty multi-slot wrapper -> remove entire template to avoid dangling commas
        return { expr: head + tailAfterClose, cursor: head.length };
      }
    }

    // 4) Empty '()' pair
    if (before.endsWith('(') && after.startsWith(')')) {
      return { expr: before.slice(0, -1) + after.slice(1), cursor: cursor - 1 };
    }

    // 5) Cursor right after ')'
    if (before.endsWith(')')) {
      const openIdx = findMatchingOpen(before, before.length - 1);
      if (openIdx !== -1) {
        // Check if this ')' is end of (num)/(den)
        const fracTpl = findTemplates(expr).find(t => t.kind === 'frac' && t.end === cursor);
        if (fracTpl) {
          const nEmpty = fracTpl.slots[0].start === fracTpl.slots[0].end;
          const dEmpty = fracTpl.slots[1].start === fracTpl.slots[1].end;
          if (nEmpty && dEmpty) {
            return { expr: expr.slice(0, fracTpl.start) + after, cursor: fracTpl.start };
          }
          // Step inside denominator before ')'
          return { expr, cursor: cursor - 1 };
        }
        const prefix = openIdx > 0 ? before.slice(0, openIdx).match(/(?:\^|[a-zA-Z_]+)$/) : null;
        if (prefix) {
          const inner = before.slice(openIdx + 1, -1);
          const startRm = openIdx - prefix[0].length;
          if (/^,*$/.test(inner)) {
            return { expr: before.slice(0, startRm) + after, cursor: startRm };
          }
          // Non-empty template: step inside right before ')' so user edits slots safely
          if (inner.includes(',')) {
            return { expr, cursor: cursor - 1 };
          }
          return { expr: before.slice(0, -2) + ')' + after, cursor: cursor - 2 };
        }
      }
      return { expr: before.slice(0, -1) + after, cursor: cursor - 1 };
    }

    // 6) Atomic token delete (PreAns, Ans, ÷R)
    for (const tok of ['PreAns', 'Ans', '÷R']) {
      if (before.endsWith(tok)) {
        return { expr: before.slice(0, -tok.length) + after, cursor: cursor - tok.length };
      }
    }

    return { expr: before.slice(0, -1) + after, cursor: cursor - 1 };
  }

  function hasTallMathHtml(html) {
    const s = String(html || '');
    return s.includes('mp-frac') || s.includes('mp-bigop') || s.includes('mp-mat') || s.includes('mp-abs-wrap');
  }

  function tryEvalSimpleNum(str) {
    const s = String(str || '').trim().replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    if (!s || !/^[0-9+\-*/().\s]+$/.test(s)) return NaN;
    try {
      // eslint-disable-next-line no-new-func
      const v = Function('"use strict";return (' + s + ')')();
      return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
    } catch (_) {
      return NaN;
    }
  }

  function diagnoseError(rawExpr, rawErrMsg, opts = {}) {
    const expr = String(rawExpr || '');
    const msg = String(rawErrMsg || '');
    const clamp = (p) => Math.max(0, Math.min(expr.length, p));

    if (/Cannot Solve|Can't Solve|Không thể giải/i.test(msg)) {
      return {
        type: 'cannot_solve',
        titleVi: 'Cannot Solve',
        titleEn: 'Cannot Solve',
        errorPos: clamp(expr.length),
        reasonVi: 'Không thể giải — thử giá trị ban đầu khác',
        reasonEn: 'Try another initial guess'
      };
    }
    if (/Length ERROR/i.test(msg)) {
      return {
        type: 'length',
        titleVi: 'Lỗi độ dài',
        titleEn: 'Length ERROR',
        errorPos: expr.length,
        reasonVi: 'Biểu thức vượt quá 500 ký tự',
        reasonEn: 'Expression exceeds 500 characters'
      };
    }
    if (/Stack ERROR/i.test(msg)) {
      return {
        type: 'stack',
        titleVi: 'Lỗi tràn bộ nhớ',
        titleEn: 'Stack ERROR',
        errorPos: expr.length,
        reasonVi: 'Biểu thức lồng nhau quá sâu',
        reasonEn: 'Expression nested too deeply'
      };
    }

    // 1) Empty slots inside 2D templates
    const templates = findTemplates(expr);
    for (const tpl of templates) {
      for (const sl of tpl.slots) {
        if (expr.slice(sl.start, sl.end).trim() === '') {
          return {
            type: 'syntax',
            titleVi: 'Lỗi cú pháp',
            titleEn: 'Syntax ERROR',
            errorPos: clamp(sl.start),
            reasonVi: 'Còn ô trống chưa nhập giá trị',
            reasonEn: 'Empty input slot'
          };
        }
      }
    }

    // 2) Double decimal point in a number (e.g. 1.2.3)
    const numRe = /\d*\.[\d.]*/g;
    let nm;
    while ((nm = numRe.exec(expr)) !== null) {
      const firstDot = nm[0].indexOf('.');
      const secondDot = nm[0].indexOf('.', firstDot + 1);
      if (secondDot !== -1) {
        return {
          type: 'syntax',
          titleVi: 'Lỗi cú pháp',
          titleEn: 'Syntax ERROR',
          errorPos: clamp(nm.index + secondDot),
          reasonVi: 'Số thập phân có nhiều dấu chấm',
          reasonEn: 'Multiple decimal points'
        };
      }
    }

    // 3) Invalid consecutive operators (note: ++, +-, --, -+, *+, *-, /+, /- are valid unary)
    const isBinaryOnly = (ch) => ch === '*' || ch === '/' || ch === '×' || ch === '÷' || ch === '^';
    for (let i = 0; i < expr.length - 1; i++) {
      const a = expr[i], b = expr[i + 1];
      if (a === '÷' && b === 'R') { i++; continue; }
      const aOp = '+-−*×/÷^'.includes(a);
      const bBin = isBinaryOnly(b);
      if (aOp && bBin) {
        const prettyA = a === '*' ? '×' : a === '/' ? '÷' : a;
        const prettyB = b === '*' ? '×' : b === '/' ? '÷' : b;
        return {
          type: 'syntax',
          titleVi: 'Lỗi cú pháp',
          titleEn: 'Syntax ERROR',
          errorPos: clamp(i + 1),
          reasonVi: `Dấu ${prettyA} và ${prettyB} đứng liền nhau`,
          reasonEn: `Consecutive operators ${prettyA}${prettyB}`
        };
      }
      if (expr.slice(i, i + 2) === '÷R' && i + 2 < expr.length && isBinaryOnly(expr[i + 2])) {
        return {
          type: 'syntax',
          titleVi: 'Lỗi cú pháp',
          titleEn: 'Syntax ERROR',
          errorPos: clamp(i + 2),
          reasonVi: 'Thiếu số chia sau ÷R',
          reasonEn: 'Missing divisor after ÷R'
        };
      }
    }

    // 4) Leading invalid binary operator or trailing operator
    const trimmedStart = expr.search(/\S/);
    if (trimmedStart !== -1 && '*×/÷^!%'.includes(expr[trimmedStart])) {
      return {
        type: 'syntax',
        titleVi: 'Lỗi cú pháp',
        titleEn: 'Syntax ERROR',
        errorPos: clamp(trimmedStart),
        reasonVi: 'Thiếu toán hạng đầu biểu thức',
        reasonEn: 'Leading operator'
      };
    }
    const trimmedEnd = expr.trimEnd();
    if (trimmedEnd && ('+-−*×/÷^('.includes(trimmedEnd[trimmedEnd.length - 1]) || trimmedEnd.endsWith('÷R'))) {
      return {
        type: 'syntax',
        titleVi: 'Lỗi cú pháp',
        titleEn: 'Syntax ERROR',
        errorPos: clamp(trimmedEnd.length),
        reasonVi: 'Biểu thức chưa hoàn chỉnh',
        reasonEn: 'Incomplete expression'
      };
    }

    // 5) Unmatched closing parenthesis ')'
    let bal = 0;
    for (let i = 0; i < expr.length; i++) {
      if (expr[i] === '(') bal++;
      else if (expr[i] === ')') {
        bal--;
        if (bal < 0) {
          return {
            type: 'syntax',
            titleVi: 'Lỗi cú pháp',
            titleEn: 'Syntax ERROR',
            errorPos: clamp(i),
            reasonVi: 'Dư dấu ngoặc đóng )',
            reasonEn: 'Unmatched closing parenthesis'
          };
        }
      }
    }

    // 6) Math ERROR positioning
    const isMath = /Math ERROR|Chia cho 0/i.test(msg);
    if (isMath) {
      // Division by zero inside (num)/(den)
      for (const tpl of templates) {
        if (tpl.kind === 'frac') {
          const den = expr.slice(tpl.slots[1].start, tpl.slots[1].end);
          const v = tryEvalSimpleNum(den);
          if (Number.isFinite(v) && Math.abs(v) < 1e-13) {
            return {
              type: 'math',
              titleVi: 'Lỗi phép tính',
              titleEn: 'Math ERROR',
              errorPos: clamp(tpl.slots[1].end),
              reasonVi: 'Đang chia cho 0',
              reasonEn: 'Division by zero'
            };
          }
        }
      }
      // Division by zero via inline '/' or '÷' or '÷R'
      const divRe = /(÷R|[\/÷])\s*(\([^()]*\)|[0-9.]+)/g;
      let dm;
      while ((dm = divRe.exec(expr)) !== null) {
        const v = tryEvalSimpleNum(dm[2]);
        if (Number.isFinite(v) && Math.abs(v) < 1e-13) {
          return {
            type: 'math',
            titleVi: 'Lỗi phép tính',
            titleEn: 'Math ERROR',
            errorPos: clamp(dm.index + dm[0].length),
            reasonVi: 'Đang chia cho 0',
            reasonEn: 'Division by zero'
          };
        }
      }
      // Negative square root when not in Complex mode
      if (!opts.isComplex) {
        for (const tpl of templates) {
          if (tpl.kind === 'sqrt') {
            const body = expr.slice(tpl.slots[0].start, tpl.slots[0].end);
            const v = tryEvalSimpleNum(body);
            if (Number.isFinite(v) && v < 0) {
              return {
                type: 'math',
                titleVi: 'Lỗi phép tính',
                titleEn: 'Math ERROR',
                errorPos: clamp(tpl.slots[0].end),
                reasonVi: 'Căn bậc hai của số âm',
                reasonEn: 'Square root of negative number'
              };
            }
          }
        }
      }
      // Invalid log / ln / logb domain
      for (const tpl of templates) {
        if (tpl.kind === 'logb' && tpl.slots.length >= 2) {
          const baseS = expr.slice(tpl.slots[0].start, tpl.slots[0].end);
          const argS = expr.slice(tpl.slots[1].start, tpl.slots[1].end);
          const bv = tryEvalSimpleNum(baseS);
          if (Number.isFinite(bv) && (bv <= 0 || Math.abs(bv - 1) < 1e-12)) {
            return {
              type: 'math',
              titleVi: 'Lỗi phép tính',
              titleEn: 'Math ERROR',
              errorPos: clamp(tpl.slots[0].end),
              reasonVi: 'Cơ số logarit phải > 0 và ≠ 1',
              reasonEn: 'Logarithm base must be > 0 and ≠ 1'
            };
          }
          const av = tryEvalSimpleNum(argS);
          if (Number.isFinite(av) && av <= 0) {
            return {
              type: 'math',
              titleVi: 'Lỗi phép tính',
              titleEn: 'Math ERROR',
              errorPos: clamp(tpl.slots[1].end),
              reasonVi: 'Biểu thức trong logarit phải > 0',
              reasonEn: 'Logarithm argument must be > 0'
            };
          }
        }
      }
      const lnRe = /(ln|log)\(([^()]*)\)/g;
      let lm;
      while ((lm = lnRe.exec(expr)) !== null) {
        const v = tryEvalSimpleNum(lm[2]);
        if (Number.isFinite(v) && v <= 0) {
          return {
            type: 'math',
            titleVi: 'Lỗi phép tính',
            titleEn: 'Math ERROR',
            errorPos: clamp(lm.index + lm[1].length + 1 + lm[2].length),
            reasonVi: 'Biểu thức trong logarit phải > 0',
            reasonEn: 'Logarithm argument must be > 0'
          };
        }
      }
      return {
        type: 'math',
        titleVi: 'Lỗi phép tính',
        titleEn: 'Math ERROR',
        errorPos: expr.length,
        reasonVi: msg.replace(/^Math ERROR:\s*/i, '') || 'Phép tính không xác định',
        reasonEn: msg.replace(/^Math ERROR:\s*/i, '') || 'Math error'
      };
    }

    return {
      type: 'syntax',
      titleVi: 'Lỗi cú pháp',
      titleEn: 'Syntax ERROR',
      errorPos: expr.length,
      reasonVi: msg.replace(/^Syntax ERROR:\s*/i, '') || 'Biểu thức không hợp lệ',
      reasonEn: msg.replace(/^Syntax ERROR:\s*/i, '') || 'Invalid syntax'
    };
  }

  const CasioMathPrintEditor = {
    TEMPLATE_FUNCS,
    findMatchParen,
    findMatchingOpen,
    findTemplates,
    findEnclosingTemplates,
    insertTemplate,
    moveCursor,
    deleteAtCursor,
    hasTallMathHtml,
    diagnoseError
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioMathPrintEditor;
  if (root) root.CasioMathPrintEditor = CasioMathPrintEditor;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

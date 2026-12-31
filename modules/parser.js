/* =============================================================================
   MODULE: CasioMathParser (Tokenizer, AST Parser, Symbolic Diff/Int, Dual Evaluator)
   Works in both Browser (globalThis.CasioMathParser) and Node.js (module.exports)
   ============================================================================= */
(function (root) {
  'use strict';

  const MAX_EXPR_LENGTH = 500;
  const MAX_DEPTH = 60;

  function getExact() {
    if (root && root.CasioExactEngine) return root.CasioExactEngine;
    
    return null;
  }

  function preprocessExpr(raw) {
    let s = String(raw || '').trim();
    if (s.length > MAX_EXPR_LENGTH) throw new Error('Length ERROR: Biểu thức quá dài (>500 ký tự)');
    s = s
      .replace(/×/g, '*').replace(/÷R/g, '÷R').replace(/÷(?!R)/g, '/')
      .replace(/[−–—]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁻¹/g, '^(-1)')
      .replace(/∠/g, '@').replace(/°/g, 'deg')
      .replace(/log₁₀\(/g, 'log(').replace(/sin⁻¹\(/g, 'asin(')
      .replace(/cos⁻¹\(/g, 'acos(').replace(/tan⁻¹\(/g, 'atan(')
      .replace(/sinh⁻¹\(/g, 'asinh(').replace(/cosh⁻¹\(/g, 'acosh(').replace(/tanh⁻¹\(/g, 'atanh(')
      .replace(/10\^\(/g, '10^(').replace(/e\^\(/g, 'exp(');
    // Mixed fraction syntax a⌟b⌟c -> mixed(a,b,c)
    s = s.replace(/(\d+)\s*⌟\s*(\d+)\s*⌟\s*(\d+)/g, 'mixed($1,$2,$3)');
    return s;
  }

  function tokenize(rawExpr) {
    const expr = preprocessExpr(rawExpr);
    if (!expr) throw new Error('Syntax ERROR: Biểu thức rỗng');
    const tokens = [];
    let i = 0;
    const n = expr.length;

    while (i < n) {
      const c = expr[i];
      if (/\s/.test(c)) { i++; continue; }

      // ÷R integer division with remainder
      if (expr.slice(i, i + 2) === '÷R') {
        tokens.push({ t: 'op', v: '÷R' }); i += 2; continue;
      }

      // Numbers (including decimals and scientific notation)
      if (/[0-9.]/.test(c)) {
        let j = i, dot = 0;
        while (j < n && /[0-9.]/.test(expr[j])) {
          if (expr[j] === '.') dot++;
          j++;
        }
        if (dot > 1) throw new Error('Syntax ERROR: Số thập phân không hợp lệ');
        // Scientific notation e.g. 1.5E-3 or 2e5 (only when followed by digits or +/-digits)
        if (j < n && (expr[j] === 'E' || expr[j] === 'e')) {
          const rest = expr.slice(j + 1);
          const em = rest.match(/^[+-]?\d+/);
          if (em) j += 1 + em[0].length;
        }
        const numStr = expr.slice(i, j);
        if (numStr === '.') throw new Error('Syntax ERROR');
        tokens.push({ t: 'num', v: numStr, isDec: numStr.includes('.') || /[eE]/.test(numStr) });
        i = j; continue;
      }

      // Identifiers (functions, constants, variables, P/C combinatorics)
      if (/[a-zA-Z_]/.test(c)) {
        let j = i;
        while (j < n && /[a-zA-Z_]/.test(expr[j])) j++;
        const word = expr.slice(i, j);
        const lower = word.toLowerCase();
        const prev = tokens[tokens.length - 1];
        // Handle 12P3 / 12C3 combinatorics
        if ((word === 'P' || word === 'C') && prev && (prev.t === 'num' || prev.t === 'rp' || prev.t === 'id')) {
          tokens.push({ t: 'comb', v: word });
          i = j; continue;
        }
        const KNOWN_WORDS = new Set([
          'sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','asinh','acosh','atanh',
          'log','ln','logb','sqrt','cbrt','nroot','abs','arg','conj','gcd','lcm',
          'int','ddx','lim','sum','prod','pol','rec','ran','ranint','atwt','mixed','exp',
          'pi','ans','preans','deg','e','i'
        ]);
        if (KNOWN_WORDS.has(lower)) {
          if (lower === 'deg') tokens.push({ t: 'deg', v: '°' });
          else tokens.push({ t: 'id', v: word, low: lower });
        } else if (word.length > 1 && /^[A-Fa-fxyzMeI]+$/.test(word)) {
          // Split implicit variable chains like "2xy" -> x, y
          for (const ch of word) tokens.push({ t: 'id', v: ch, low: ch.toLowerCase() });
        } else {
          tokens.push({ t: 'id', v: word, low: lower });
        }
        i = j; continue;
      }

      if (c === '(') { tokens.push({ t: 'lp', v: '(' }); i++; continue; }
      if (c === ')') { tokens.push({ t: 'rp', v: ')' }); i++; continue; }
      if (c === ',') { tokens.push({ t: 'comma', v: ',' }); i++; continue; }
      if ('+-*/^!%@'.includes(c)) { tokens.push({ t: 'op', v: c }); i++; continue; }

      throw new Error(`Syntax ERROR: Ký tự không hợp lệ "${c}"`);
    }
    return tokens;
  }

  const FUNC_NAMES = new Set([
    'sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','asinh','acosh','atanh',
    'log','ln','logb','sqrt','cbrt','nroot','abs','arg','conj','gcd','lcm',
    'int','ddx','lim','sum','prod','pol','rec','ran','ranint','atwt','mixed','exp'
  ]);

  function parseToAST(rawExpr) {
    const tokens = tokenize(rawExpr);
    let pos = 0;
    let depth = 0;

    function peek(off = 0) { return tokens[pos + off]; }
    function next() { return tokens[pos++]; }
    function enter() { if (++depth > MAX_DEPTH) throw new Error('Stack ERROR: Biểu thức lồng nhau quá sâu'); }
    function leave() { depth--; }

    function parseAddSub() {
      enter();
      let left = parseMulDiv();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = next().v;
        const right = parseMulDiv();
        left = { type: 'BinOp', op, left, right };
      }
      leave();
      return left;
    }

    function parseMulDiv() {
      enter();
      let left = parseImplicitMul();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '÷R')) {
        const op = next().v;
        const right = parseImplicitMul();
        left = { type: 'BinOp', op, left, right };
      }
      leave();
      return left;
    }

    function canStartImplicit(tk) {
      if (!tk) return false;
      return tk.t === 'lp' || tk.t === 'id' || tk.t === 'num';
    }

    function parseImplicitMul() {
      enter();
      let left = parseComb();
      while (canStartImplicit(peek())) {
        const right = parseComb();
        left = { type: 'BinOp', op: '*', implicit: true, left, right };
      }
      leave();
      return left;
    }

    function parseComb() {
      enter();
      let left = parseUnary();
      while (peek() && peek().t === 'comb') {
        const op = next().v;
        const right = parseUnary();
        left = { type: 'BinOp', op, left, right };
      }
      leave();
      return left;
    }

    function parseUnary() {
      enter();
      if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = next().v;
        const arg = parseUnary();
        leave();
        return op === '-' ? { type: 'Unary', op: '-', arg } : arg;
      }
      const res = parsePolar();
      leave();
      return res;
    }

    function parsePolar() {
      enter();
      let left = parsePower();
      if (peek() && peek().t === 'op' && peek().v === '@') {
        next();
        const right = parsePower();
        left = { type: 'BinOp', op: '@', left, right };
      }
      leave();
      return left;
    }

    function parsePower() {
      enter();
      let base = parsePostfix();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        next();
        const exp = parseUnary(); // Right-associative: 2^3^2 = 2^(3^2), 2^-3 = 2^(-3)
        base = { type: 'BinOp', op: '^', left: base, right: exp };
      }
      leave();
      return base;
    }

    function parsePostfix() {
      enter();
      let node = parsePrimary();
      while (peek() && ((peek().t === 'op' && (peek().v === '!' || peek().v === '%')) || peek().t === 'deg')) {
        const tk = next();
        node = { type: 'Postfix', op: tk.t === 'deg' ? '°' : tk.v, arg: node };
      }
      leave();
      return node;
    }

    function parsePrimary() {
      const tk = peek();
      if (!tk) throw new Error('Syntax ERROR: Biểu thức chưa hoàn chỉnh');

      if (tk.t === 'num') {
        next();
        return { type: 'Num', raw: tk.v, isDec: tk.isDec };
      }

      if (tk.t === 'lp') {
        next();
        const expr = parseAddSub();
        if (!peek() || peek().t !== 'rp') throw new Error('Syntax ERROR: Thiếu dấu ngoặc đóng )');
        next();
        return expr;
      }

      if (tk.t === 'id') {
        next();
        const low = tk.low;
        if (FUNC_NAMES.has(low)) {
          // Function call with parentheses or single-term argument (e.g. sqrt 12, sin 30)
          if (peek() && peek().t === 'lp') {
            next();
            const args = [];
            if (peek() && peek().t !== 'rp') {
              args.push(parseAddSub());
              while (peek() && peek().t === 'comma') {
                next();
                args.push(parseAddSub());
              }
            }
            if (!peek() || peek().t !== 'rp') throw new Error(`Syntax ERROR: Thiếu dấu ) cho hàm ${tk.v}`);
            next();
            return { type: 'Call', name: low, args };
          }
          // Implicit single argument like "sqrt12" or "sin30"
          if (low === 'ran') return { type: 'Call', name: 'ran', args: [] };
          const arg = parseUnary();
          return { type: 'Call', name: low, args: [arg] };
        }
        return { type: 'Var', name: tk.v, low };
      }

      throw new Error(`Syntax ERROR: Không hiểu "${tk.v}"`);
    }

    const ast = parseAddSub();
    if (pos < tokens.length) {
      throw new Error(`Syntax ERROR: Dư ký tự "${tokens[pos].v}"`);
    }
    return ast;
  }

  /* ===========================================================================
     SYMBOLIC DIFFERENTIATION & POLYNOMIAL INTEGRATION ON AST
     =========================================================================== */
  function isNumNode(n, val = null) {
    if (!n || n.type !== 'Num') return false;
    return val === null ? true : Number(n.raw) === val;
  }

  function simplifyAST(node) {
    if (!node) return node;
    if (node.type === 'Unary') {
      const a = simplifyAST(node.arg);
      if (node.op === '-' && isNumNode(a, 0)) return { type: 'Num', raw: '0', isDec: false };
      if (node.op === '-' && a.type === 'Unary' && a.op === '-') return a.arg;
      return { type: 'Unary', op: node.op, arg: a };
    }
    if (node.type === 'Call') {
      return { type: 'Call', name: node.name, args: node.args.map(simplifyAST) };
    }
    if (node.type === 'BinOp') {
      const l = simplifyAST(node.left), r = simplifyAST(node.right);
      if (l.type === 'Num' && r.type === 'Num' && !l.isDec && !r.isDec) {
        const a = Number(l.raw), b = Number(r.raw);
        if (node.op === '+') return { type: 'Num', raw: String(a + b), isDec: false };
        if (node.op === '-') return { type: 'Num', raw: String(a - b), isDec: false };
        if (node.op === '*') return { type: 'Num', raw: String(a * b), isDec: false };
        if (node.op === '^' && b >= 0 && b <= 10) return { type: 'Num', raw: String(Math.pow(a, b)), isDec: false };
      }
      if (node.op === '+') {
        if (isNumNode(l, 0)) return r;
        if (isNumNode(r, 0)) return l;
      }
      if (node.op === '-') {
        if (isNumNode(r, 0)) return l;
        if (isNumNode(l, 0)) return simplifyAST({ type: 'Unary', op: '-', arg: r });
      }
      if (node.op === '*') {
        if (isNumNode(l, 0) || isNumNode(r, 0)) return { type: 'Num', raw: '0', isDec: false };
        if (isNumNode(l, 1)) return r;
        if (isNumNode(r, 1)) return l;
        // Fold c1 * (c2 * u) -> (c1*c2) * u
        if (l.type === 'Num' && r.type === 'BinOp' && r.op === '*' && r.left.type === 'Num') {
          return simplifyAST({ type: 'BinOp', op: '*', left: { type: 'Num', raw: String(Number(l.raw) * Number(r.left.raw)), isDec: l.isDec || r.left.isDec }, right: r.right });
        }
      }
      if (node.op === '/') {
        if (isNumNode(l, 0)) return { type: 'Num', raw: '0', isDec: false };
        if (isNumNode(r, 1)) return l;
      }
      if (node.op === '^') {
        if (isNumNode(r, 0)) return { type: 'Num', raw: '1', isDec: false };
        if (isNumNode(r, 1)) return l;
        if (isNumNode(l, 0)) return { type: 'Num', raw: '0', isDec: false };
        if (isNumNode(l, 1)) return { type: 'Num', raw: '1', isDec: false };
      }
      return { type: 'BinOp', op: node.op, left: l, right: r };
    }
    return node;
  }

  function dependsOn(node, varName = 'x') {
    if (!node) return false;
    if (node.type === 'Var') return node.low === varName.toLowerCase();
    if (node.type === 'Unary' || node.type === 'Postfix') return dependsOn(node.arg, varName);
    if (node.type === 'BinOp') return dependsOn(node.left, varName) || dependsOn(node.right, varName);
    if (node.type === 'Call') return node.args.some(a => dependsOn(a, varName));
    return false;
  }

  function diffAST(node, varName = 'x') {
    const N = (v) => ({ type: 'Num', raw: String(v), isDec: !Number.isInteger(v) });
    const Bin = (op, left, right) => ({ type: 'BinOp', op, left, right });
    const Call = (name, args) => ({ type: 'Call', name, args });

    if (!dependsOn(node, varName)) return N(0);
    if (node.type === 'Var') return node.low === varName.toLowerCase() ? N(1) : N(0);
    if (node.type === 'Unary') return { type: 'Unary', op: node.op, arg: diffAST(node.arg, varName) };

    if (node.type === 'BinOp') {
      const u = node.left, v = node.right;
      const du = diffAST(u, varName), dv = diffAST(v, varName);
      if (node.op === '+' || node.op === '-') return Bin(node.op, du, dv);
      if (node.op === '*') return Bin('+', Bin('*', du, v), Bin('*', u, dv));
      if (node.op === '/') return Bin('/', Bin('-', Bin('*', du, v), Bin('*', u, dv)), Bin('^', v, N(2)));
      if (node.op === '^') {
        if (!dependsOn(v, varName)) {
          // Power rule: v * u^(v-1) * du
          return Bin('*', Bin('*', v, Bin('^', u, Bin('-', v, N(1)))), du);
        }
        if (!dependsOn(u, varName)) {
          // Exponential rule: u^v * ln(u) * dv
          return Bin('*', Bin('*', node, Call('ln', [u])), dv);
        }
        // General u^v = exp(v * ln(u))
        return Bin('*', node, Bin('+', Bin('*', dv, Call('ln', [u])), Bin('*', v, Bin('/', du, u))));
      }
    }

    if (node.type === 'Call' && node.args.length === 1) {
      const u = node.args[0], du = diffAST(u, varName);
      switch (node.name) {
        case 'sin': return Bin('*', Call('cos', [u]), du);
        case 'cos': return Bin('*', { type: 'Unary', op: '-', arg: Call('sin', [u]) }, du);
        case 'tan': return Bin('/', du, Bin('^', Call('cos', [u]), N(2)));
        case 'ln': return Bin('/', du, u);
        case 'log': return Bin('/', du, Bin('*', u, Call('ln', [N(10)])));
        case 'exp': return Bin('*', Call('exp', [u]), du);
        case 'sqrt': return Bin('/', du, Bin('*', N(2), Call('sqrt', [u])));
        default: return null;
      }
    }
    return null;
  }

  function astToString(node, parentPrec = 0) {
    if (!node) return '';
    if (node.type === 'Num') return node.raw;
    if (node.type === 'Var') return node.name;
    if (node.type === 'Unary') {
      const s = astToString(node.arg, 3);
      return node.op === '-' ? `-${s}` : s;
    }
    if (node.type === 'Postfix') return `${astToString(node.arg, 5)}${node.op}`;
    if (node.type === 'Call') return `${node.name}(${node.args.map(a => astToString(a, 0)).join(', ')})`;
    if (node.type === 'BinOp') {
      const precMap = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
      const p = precMap[node.op] || 2;
      const l = astToString(node.left, p);
      const r = astToString(node.right, node.op === '^' ? p : p + 1);
      let s;
      if (node.op === '*' && node.left.type === 'Num' && (node.right.type === 'Var' || node.right.type === 'BinOp' && node.right.op === '^' && node.right.left.type === 'Var')) {
        s = `${l}${r}`;
      } else if (node.op === '+' || node.op === '-') {
        s = `${l} ${node.op} ${r}`;
      } else {
        s = `${l}${node.op}${r}`;
      }
      return p < parentPrec ? `(${s})` : s;
    }
    return '';
  }

  // Extract polynomial coefficients map { deg -> ExactFrac } if AST is a pure polynomial in varName
  function extractPolynomial(node, varName = 'x') {
    const E = getExact();
    if (!E) return null;
    const { ExactFrac } = E;

    const addPoly = (a, b, sign = 1n) => {
      const out = new Map(a);
      for (const [d, c] of b.entries()) {
        const cur = out.get(d) || new ExactFrac(0n, 1n);
        const nxt = sign === 1n ? cur.add(c) : cur.sub(c);
        if (nxt.isZero()) out.delete(d); else out.set(d, nxt);
      }
      return out;
    };
    const mulPoly = (a, b) => {
      const out = new Map();
      for (const [d1, c1] of a.entries()) {
        for (const [d2, c2] of b.entries()) {
          if (d1 + d2 > 12) return null;
          const cur = out.get(d1 + d2) || new ExactFrac(0n, 1n);
          const nxt = cur.add(c1.mul(c2));
          if (nxt.isZero()) out.delete(d1 + d2); else out.set(d1 + d2, nxt);
        }
      }
      return out;
    };

    if (node.type === 'Num') {
      const f = ExactFrac.fromString(node.raw);
      return f ? new Map([[0, f]]) : null;
    }
    if (node.type === 'Var') {
      if (node.low === varName.toLowerCase()) return new Map([[1, new ExactFrac(1n, 1n)]]);
      return null;
    }
    if (node.type === 'Unary') {
      const p = extractPolynomial(node.arg, varName);
      if (!p) return null;
      return node.op === '-' ? addPoly(new Map(), p, -1n) : p;
    }
    if (node.type === 'BinOp') {
      const p1 = extractPolynomial(node.left, varName);
      const p2 = extractPolynomial(node.right, varName);
      if (!p1 || !p2) return null;
      if (node.op === '+') return addPoly(p1, p2, 1n);
      if (node.op === '-') return addPoly(p1, p2, -1n);
      if (node.op === '*') return mulPoly(p1, p2);
      if (node.op === '/') {
        if (p2.size === 1 && p2.has(0)) {
          const c = p2.get(0);
          if (c.isZero()) throw new Error('Math ERROR: Chia cho 0');
          const inv = new Map([[0, new ExactFrac(c.d, c.n)]]);
          return mulPoly(p1, inv);
        }
        return null;
      }
      if (node.op === '^') {
        if (p2.size === 1 && p2.has(0)) {
          const expF = p2.get(0);
          if (expF.isInt() && expF.n >= 0n && expF.n <= 10n) {
            let acc = new Map([[0, new ExactFrac(1n, 1n)]]);
            for (let i = 0n; i < expF.n; i++) { acc = mulPoly(acc, p1); if (!acc) return null; }
            return acc;
          }
        }
        return null;
      }
    }
    return null;
  }

  // Exact definite integral for polynomial AST on exact rational bounds [a, b]
  function exactPolyIntegral(node, aFrac, bFrac, varName = 'x') {
    const E = getExact();
    if (!E || !aFrac || !bFrac) return null;
    const { ExactFrac, ExactVal } = E;
    const poly = extractPolynomial(node, varName);
    if (!poly) return null;

    const evalAnti = (xFrac) => {
      let sum = new ExactFrac(0n, 1n);
      for (const [deg, coeff] of poly.entries()) {
        const pow = xFrac.powInt(deg + 1);
        if (!pow) return null;
        sum = sum.add(coeff.div(new ExactFrac(BigInt(deg + 1), 1n)).mul(pow));
      }
      return sum;
    };
    const Fb = evalAnti(bFrac), Fa = evalAnti(aFrac);
    if (!Fb || !Fa) return null;
    return ExactVal.fromFrac(Fb.sub(Fa), true);
  }

  // Evaluate AST in Exact Mode (returns ExactVal or null if cannot be represented exactly)
  function evalASTExact(node, ctx) {
    const E = getExact();
    if (!E) return null;
    const { ExactFrac, ExactVal, exactTrig, exactLogBase, factorialBig, nPrBig, nCrBig, gcdBig, lcmBig } = E;

    if (node.type === 'Num') {
      const f = ExactFrac.fromString(node.raw);
      return f ? ExactVal.fromFrac(f, !node.isDec) : null;
    }
    if (node.type === 'Var') {
      const low = node.low;
      if (low === 'pi') return ExactVal.pi();
      if (low === 'e' || low === 'i') return null; // Transcendental / Complex handled in numeric or special Call
      // Check extraVars or varsMap
      const vMap = ctx.extraVars || {};
      const gMap = ctx.varsMap || {};
      let val = undefined;
      if (Object.prototype.hasOwnProperty.call(vMap, node.name)) val = vMap[node.name];
      else if (Object.prototype.hasOwnProperty.call(vMap, low)) val = vMap[low];
      else if (low === 'ans' && Object.prototype.hasOwnProperty.call(gMap, 'Ans')) val = gMap.Ans;
      else if (low === 'preans' && Object.prototype.hasOwnProperty.call(gMap, 'PreAns')) val = gMap.PreAns;
      else if (Object.prototype.hasOwnProperty.call(gMap, node.name)) val = gMap[node.name];
      if (val instanceof ExactVal) return val;
      if (typeof val === 'number' && Number.isFinite(val)) {
        if (Number.isInteger(val)) return ExactVal.fromInt(val);
        return null;
      }
      return null;
    }
    if (node.type === 'Unary') {
      const a = evalASTExact(node.arg, ctx);
      return a ? (node.op === '-' ? a.neg() : a) : null;
    }
    if (node.type === 'Postfix') {
      const a = evalASTExact(node.arg, ctx);
      if (!a || !a.isPureRational()) return null;
      const r = a.getRational();
      if (node.op === '!') {
        if (!r.isInt() || r.n < 0n || r.n > 500n) return null;
        return ExactVal.fromFrac(new ExactFrac(factorialBig(Number(r.n)), 1n), a.exactOrigin);
      }
      if (node.op === '%') {
        return ExactVal.fromFrac(r.div(new ExactFrac(100n, 1n)), a.exactOrigin);
      }
      if (node.op === '°') return a; // Handled by trig
      return null;
    }
    if (node.type === 'BinOp') {
      const l = evalASTExact(node.left, ctx);
      const r = evalASTExact(node.right, ctx);
      if (!l || !r) return null;
      if (node.op === '+') return l.add(r);
      if (node.op === '-') return l.sub(r);
      if (node.op === '*') return l.mul(r);
      if (node.op === '/') return l.div(r);
      if (node.op === '^') {
        if (r.isPureRational()) {
          const rf = r.getRational();
          if (rf.isInt()) return l.powInt(Number(rf.n));
          // Square root via ^(1/2)
          if (rf.n === 1n && rf.d === 2n) return l.sqrt();
        }
        return null;
      }
      if (node.op === 'P' || node.op === 'C') {
        if (!l.isPureRational() || !r.isPureRational()) return null;
        const lf = l.getRational(), rf = r.getRational();
        if (!lf.isInt() || !rf.isInt()) return null;
        const val = node.op === 'P' ? nPrBig(Number(lf.n), Number(rf.n)) : nCrBig(Number(lf.n), Number(rf.n));
        return ExactVal.fromFrac(new ExactFrac(val, 1n), true);
      }
      return null;
    }
    if (node.type === 'Call') {
      const nm = node.name;
      // Special exact ln(e) = 1 and ln(e^k) = k
      if (nm === 'ln' && node.args.length === 1) {
        const arg = node.args[0];
        if (arg.type === 'Var' && arg.low === 'e') return ExactVal.fromInt(1);
        if (arg.type === 'BinOp' && arg.op === '^' && arg.left.type === 'Var' && arg.left.low === 'e') {
          return evalASTExact(arg.right, ctx);
        }
        if (arg.type === 'Call' && arg.name === 'exp' && arg.args.length === 1) {
          return evalASTExact(arg.args[0], ctx);
        }
        const ev = evalASTExact(arg, ctx);
        if (ev && ev.isPureRational() && ev.getRational().isOne()) return ExactVal.fromInt(0);
        return null;
      }
      if (nm === 'mixed' && node.args.length === 3) {
        const w = evalASTExact(node.args[0], ctx);
        const nu = evalASTExact(node.args[1], ctx);
        const de = evalASTExact(node.args[2], ctx);
        if (w && nu && de && w.isPureRational() && nu.isPureRational() && de.isPureRational()) {
          return w.add(nu.div(de));
        }
        return null;
      }
      if (nm === 'sqrt' && node.args.length === 1) {
        const a = evalASTExact(node.args[0], ctx);
        return a ? a.sqrt() : null;
      }
      if ((nm === 'cbrt' && node.args.length === 1) || (nm === 'nroot' && node.args.length === 2)) {
        let deg = 3n;
        let valNode = node.args[0];
        if (nm === 'nroot') {
          const degEv = evalASTExact(node.args[0], ctx);
          if (!degEv || !degEv.isPureRational()) return null;
          const df = degEv.getRational();
          if (!df.isInt() || df.n < 2n || df.n > 20n) return null;
          deg = df.n;
          valNode = node.args[1];
        }
        const a = evalASTExact(valNode, ctx);
        if (!a || !a.isPureRational()) return null;
        const rf = a.getRational();
        const isNeg = rf.n < 0n;
        if (isNeg && deg % 2n === 0n) throw new Error('Math ERROR');
        const nthRootInt = (target, k) => {
          if (target === 0n) return 0n;
          if (target === 1n) return 1n;
          let lo = 1n, hi = target;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1n;
            const p = mid ** k;
            if (p === target) return mid;
            if (p < target) lo = mid + 1n;
            else hi = mid - 1n;
          }
          return null;
        };
        const absN = rf.n < 0n ? -rf.n : rf.n;
        const rn = nthRootInt(absN, deg);
        const rd = nthRootInt(rf.d, deg);
        if (rn !== null && rd !== null) {
          return ExactVal.fromFrac(new ExactFrac(isNeg ? -rn : rn, rd), a.exactOrigin);
        }
        return null;
      }
      if (nm === 'abs' && node.args.length === 1) {
        const a = evalASTExact(node.args[0], ctx);
        if (a && a.isPureRational()) return ExactVal.fromFrac(a.getRational().abs(), a.exactOrigin);
        return null;
      }
      if ((nm === 'sin' || nm === 'cos' || nm === 'tan') && node.args.length === 1) {
        const rawArg = node.args[0];
        const forcedDeg = rawArg.type === 'Postfix' && rawArg.op === '°';
        const inner = forcedDeg ? rawArg.arg : rawArg;
        const a = evalASTExact(inner, ctx);
        return exactTrig(nm, a, forcedDeg ? 'DEG' : (ctx.angleUnit || 'DEG'));
      }
      if (nm === 'log' && node.args.length === 1) {
        const a = evalASTExact(node.args[0], ctx);
        if (a && a.isPureRational()) return exactLogBase(new ExactFrac(10n, 1n), a.getRational());
        return null;
      }
      if (nm === 'logb' && node.args.length === 2) {
        const b = evalASTExact(node.args[0], ctx);
        const a = evalASTExact(node.args[1], ctx);
        if (b && a && b.isPureRational() && a.isPureRational()) return exactLogBase(b.getRational(), a.getRational());
        return null;
      }
      if ((nm === 'gcd' || nm === 'lcm') && node.args.length === 2) {
        const a = evalASTExact(node.args[0], ctx);
        const b = evalASTExact(node.args[1], ctx);
        if (a && b && a.isPureRational() && b.isPureRational()) {
          const af = a.getRational(), bf = b.getRational();
          if (af.isInt() && bf.isInt()) {
            const res = nm === 'gcd' ? gcdBig(af.n, bf.n) : lcmBig(af.n, bf.n);
            return ExactVal.fromFrac(new ExactFrac(res, 1n), true);
          }
        }
        return null;
      }
      if (nm === 'int' && node.args.length === 3) {
        const a = evalASTExact(node.args[1], ctx);
        const b = evalASTExact(node.args[2], ctx);
        if (a && b && a.isPureRational() && b.isPureRational()) {
          return exactPolyIntegral(node.args[0], a.getRational(), b.getRational(), 'x');
        }
        return null;
      }
      if (nm === 'ddx' && node.args.length === 2) {
        const dNode = simplifyAST(diffAST(node.args[0], 'x'));
        const x0 = evalASTExact(node.args[1], ctx);
        if (dNode && x0) {
          return evalASTExact(dNode, { ...ctx, extraVars: { ...(ctx.extraVars || {}), x: x0 } });
        }
        return null;
      }
      if ((nm === 'sum' || nm === 'prod') && node.args.length === 3) {
        const a = evalASTExact(node.args[1], ctx);
        const b = evalASTExact(node.args[2], ctx);
        if (a && b && a.isPureRational() && b.isPureRational()) {
          const af = a.getRational(), bf = b.getRational();
          if (af.isInt() && bf.isInt()) {
            const lo = Number(af.n), hi = Number(bf.n);
            if (hi - lo >= 0 && hi - lo <= 200) {
              let acc = nm === 'sum' ? ExactVal.fromInt(0) : ExactVal.fromInt(1);
              for (let k = lo; k <= hi; k++) {
                const term = evalASTExact(node.args[0], { ...ctx, extraVars: { ...(ctx.extraVars || {}), x: ExactVal.fromInt(k) } });
                if (!term) return null;
                acc = nm === 'sum' ? acc.add(term) : acc.mul(term);
                if (!acc) return null;
              }
              return acc;
            }
          }
        }
        return null;
      }
    }
    return null;
  }

  const CasioMathParser = {
    MAX_EXPR_LENGTH,
    MAX_DEPTH,
    preprocessExpr,
    tokenize,
    parseToAST,
    simplifyAST,
    diffAST,
    astToString,
    extractPolynomial,
    exactPolyIntegral,
    evalASTExact,
    diffExpr(rawExpr, varName = 'x') {
      const ast = parseToAST(rawExpr);
      const d = diffAST(ast, varName);
      if (!d) return null;
      return astToString(simplifyAST(d));
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CasioMathParser;
  if (root) root.CasioMathParser = CasioMathParser;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

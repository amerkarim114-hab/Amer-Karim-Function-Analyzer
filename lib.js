(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FuncLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  var FUNCS = {
    sin: function (x) { return Math.sin(x); }, cos: function (x) { return Math.cos(x); }, tan: function (x) { return Math.tan(x); },
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, floor: Math.floor, ceil: Math.ceil
  };
  var NAMES = Object.keys(FUNCS).concat(['pi', 'x', 'e']).sort(function (a, b) { return b.length - a.length; });
  function splitWord(w) {
    if (w === '') return [];
    for (var i = 0; i < NAMES.length; i++) {
      var n = NAMES[i];
      if (w.indexOf(n) === 0) { var rest = splitWord(w.slice(n.length)); if (rest) return [n].concat(rest); }
    }
    return null;
  }
  // angle mode: 'rad' or 'deg' for sin, cos, tan and inverse functions
  function tokenize(src) {
    var s = String(src).replace(/\s+/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi'), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/[0-9.]/.test(c)) {
        var m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
        if (!m) throw new Error('Bad number near "' + s.slice(i, i + 6) + '"');
        t.push({ k: 'n', v: Number(m[0]) }); i += m[0].length;
      } else if (/[a-zA-Z]/.test(c)) {
        var w = /^[a-zA-Z]+/.exec(s.slice(i))[0]; i += w.length;
        var parts = splitWord(w.toLowerCase());
        if (!parts) throw new Error('Unknown name "' + w + '". Use x, pi, e, or sin cos tan asin acos atan sqrt abs exp ln log floor ceil.');
        parts.forEach(function (pt) { t.push({ k: 'id', v: pt }); });
      } else if ('+-*/^(),'.indexOf(c) >= 0) { t.push({ k: c }); i++; }
      else throw new Error('Unexpected character "' + c + '"');
    }
    return t;
  }
  // grammar: expr = term (('+'|'-') term)* ; term = unary (('*'|'/'|implicit) unary)* ; unary = '-' unary | power ; power = atom ('^' unary)?
  function parse(src) {
    var t = tokenize(src), p = 0;
    if (!t.length) throw new Error('Type a function of x, like x^2 - 3x + 1.');
    function peek() { return t[p]; }
    function eat(k) { if (!peek() || peek().k !== k) throw new Error('Expected "' + k + '"'); return t[p++]; }
    function expr() { var l = term(); while (peek() && (peek().k === '+' || peek().k === '-')) { var op = t[p++].k, r = term(); l = { op: op, l: l, r: r }; } return l; }
    function startsAtom() { var q = peek(); return q && (q.k === 'n' || q.k === 'id' || q.k === '('); }
    function term() {
      var l = unary();
      while (true) {
        var q = peek();
        if (q && (q.k === '*' || q.k === '/')) { p++; l = { op: q.k, l: l, r: unary() }; }
        else if (startsAtom()) l = { op: '*', l: l, r: unary() }; // 2x, 3(x+1), x sin(x)
        else break;
      }
      return l;
    }
    function unary() { if (peek() && peek().k === '-') { p++; return { op: 'neg', l: unary() }; } if (peek() && peek().k === '+') { p++; return unary(); } return power(); }
    function power() { var b = atom(); if (peek() && peek().k === '^') { p++; return { op: '^', l: b, r: unary() }; } return b; }
    function atom() {
      var q = peek();
      if (!q) throw new Error('The expression ends too early.');
      if (q.k === 'n') { p++; return { num: q.v }; }
      if (q.k === '(') { p++; var e = expr(); eat(')'); return e; }
      if (q.k === 'id') {
        p++;
        if (q.v === 'x') return { x: 1 };
        if (q.v === 'pi') return { num: Math.PI };
        if (q.v === 'e') return { num: Math.E };
        if (FUNCS[q.v]) {
          if (!peek() || peek().k !== '(') throw new Error('Write ' + q.v + '(...) with brackets.');
          p++; var a = expr(); eat(')'); return { fn: q.v, a: a };
        }
        throw new Error('Unknown name "' + q.v + '". Use x, pi, e, or sin cos tan asin acos atan sqrt abs exp ln log floor ceil.');
      }
      throw new Error('Unexpected "' + q.k + '"');
    }
    var tree = expr();
    if (p < t.length) throw new Error('Unexpected "' + t[p].k + (t[p].v !== undefined ? t[p].v : '') + '" after the expression.');
    return tree;
  }
  function ev(n, x, mode) {
    if (n.num !== undefined) return n.num;
    if (n.x) return x;
    if (n.fn) {
      var a = ev(n.a, x, mode), f = n.fn;
      if (mode === 'deg') {
        if (f === 'sin' || f === 'cos' || f === 'tan') a = a * Math.PI / 180;
        else if (f === 'asin' || f === 'acos' || f === 'atan') return FUNCS[f](a) * 180 / Math.PI;
      }
      if (f === 'tan' && mode === 'deg' && Math.abs(Math.cos(a)) < 1e-12) return NaN;
      return FUNCS[f](a);
    }
    var l = ev(n.l, x, mode);
    if (n.op === 'neg') return -l;
    var r = ev(n.r, x, mode);
    switch (n.op) {
      case '+': return l + r; case '-': return l - r; case '*': return l * r;
      case '/': return r === 0 ? NaN : l / r;
      case '^': return Math.pow(l, r);
    }
    return NaN;
  }
  function compile(src, mode) {
    try { var tree = parse(src); return { ok: true, f: function (x) { return ev(tree, x, mode || 'rad'); } }; }
    catch (e) { return { ok: false, reason: e.message }; }
  }
  function table(f, a, b, n) {
    if (!(n >= 1) || n > 200 || !fin(a) || !fin(b)) return null;
    var out = [];
    for (var i = 0; i <= n; i++) { var x = n === 0 ? a : a + (b - a) * i / n; out.push({ x: x, y: f(x) }); }
    return out;
  }
  // Richardson-extrapolated central difference
  function derivative(f, x) {
    if (!fin(f(x))) return NaN;
    var h = 1e-3 * Math.max(1, Math.abs(x));
    function d(hh) { return (f(x + hh) - f(x - hh)) / (2 * hh); }
    var d1 = d(h), d2 = d(h / 2);
    var v = (4 * d2 - d1) / 3;
    return fin(v) ? v : NaN;
  }
  function tangent(f, x0) {
    var y0 = f(x0), m = derivative(f, x0);
    if (!fin(y0) || !fin(m)) return null;
    return { m: m, b: y0 - m * x0, y0: y0 };
  }
  function simpson(f, a, b, n) {
    n = n || 1000; if (n % 2) n++;
    if (!fin(a) || !fin(b)) return NaN;
    var h = (b - a) / n, s = f(a) + f(b);
    for (var i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
    return s * h / 3;
  }
  function roots(f, a, b, scan) {
    scan = scan || 2000; var out = [], prevX = a, prevY = f(a);
    if (!fin(a) || !fin(b) || a >= b) return [];
    function addRoot(r) { if (!out.some(function (o) { return Math.abs(o - r) < 1e-7 * Math.max(1, Math.abs(r)); })) out.push(r); }
    if (prevY === 0) addRoot(prevX);
    for (var i = 1; i <= scan; i++) {
      var x = a + (b - a) * i / scan, y = f(x);
      if (fin(y) && fin(prevY)) {
        if (y === 0) addRoot(x);
        else if (prevY * y < 0) {
          var lo = prevX, hi = x, flo = prevY;
          for (var k = 0; k < 100; k++) { var mid = (lo + hi) / 2, fm = f(mid); if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; } }
          var r = (lo + hi) / 2;
          if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(prevY), Math.abs(y)) * 1e3) addRoot(r); // reject jumps like tan poles
        }
      }
      prevX = x; prevY = y;
    }
    return out.sort(function (p, q) { return p - q; });
  }
  // two-sided numeric limit
  function limit(f, a) {
    var hs = [1e-2, 1e-3, 1e-4, 1e-5], L = [], R = [];
    hs.forEach(function (h) { L.push(f(a - h)); R.push(f(a + h)); });
    function settle(v) { var last = v[v.length - 1], prev = v[v.length - 2]; if (!fin(last) || !fin(prev)) return { kind: 'none' }; if (Math.abs(last) > 1e4 && Math.abs(last) > 10 * Math.abs(v[0])) return { kind: last > 0 ? '+inf' : '-inf' }; return Math.abs(last - prev) < 1e-3 * Math.max(1, Math.abs(last)) ? { kind: 'value', v: last } : { kind: 'none' }; }
    var l = settle(L), r = settle(R);
    return { left: l, right: r, exists: l.kind === 'value' && r.kind === 'value' && Math.abs(l.v - r.v) < 1e-3 * Math.max(1, Math.abs(l.v)), value: l.kind === 'value' && r.kind === 'value' ? (l.v + r.v) / 2 : null };
  }
  function signed(v, dp) { var p = Math.pow(10, dp === undefined ? 4 : dp), r = Math.round(Math.abs(v) * p) / p; return (v < 0 ? '− ' : '+ ') + r; }
  // the slope part of a line: "3x", "x", "−x", "0.5x", or nothing for a flat line
  function slopeText(m) {
    var p = 1e4, r = Math.round(m * p) / p;
    if (r === 0) return '';
    var mag = Math.abs(r);
    return (r < 0 ? '−' : '') + (mag === 1 ? '' : String(mag)) + 'x';
  }
  function lineText(m, b) {
    var p = 1e4, rb = Math.round(b * p) / p, s = slopeText(m);
    if (s === '') return 'y = ' + String(rb).replace('-', '−');
    if (rb === 0) return 'y = ' + s;
    return 'y = ' + s + (rb < 0 ? ' − ' + String(Math.abs(rb)) : ' + ' + String(rb));
  }
  return { compile: compile, table: table, derivative: derivative, tangent: tangent, simpson: simpson, roots: roots, limit: limit, lineText: lineText, slopeText: slopeText, signed: signed };
});

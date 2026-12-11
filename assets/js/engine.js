/* The notes engine. It reads plain text and works out the key terms, a summary, flashcards and quiz questions.
   Everything runs in the browser. No text is sent anywhere.

   Window API:  NotelyEngine.analyse(text)          -> { words, sents, terms, summary(k), clozes(n), cards }
                NotelyEngine.buildQuiz(a, key, n)   -> [{ q, options, correct, full }]
   To use a language model instead, see LLM_PROVIDER in workspace.js. */
(function () {
  "use strict";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\\-]/g, "\\$&"); }
  /* ---------- tiny helpers ---------- */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function dict() { return Object.create(null); }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- the offline engine ---------- */
  var STOP = Object.create(null);
  ("a an the and or but if then else when while of to in on at by for with from as is are was were be been being it its this that these those there here which who whom whose what why how not no nor so than too very can could may might must shall should will would do does did done have has had having into over under again further once only own same such both each few more most other some any all about above after before between during through up down out off also just their they them he she we you your our his her i me my us one two three way ways make makes made get gets use used uses using often called called like even much many well still every very states state exerts exert absorbs absorb stores store want wants equals equal causes cause holds hold gives give shows show contains contain measures measure controls control lowers lower raises raise drives drive forms form moves move releases release takes take happens happen depends depend includes include adds add removes remove works work links link changes change ruled rules called build builds built becomes become comes come goes go keeps keep stays stay acts act reads read means mean helps help allows allow lets let needs need gets got goes thing things type types kind part parts".split(" ")).forEach(function (w) { STOP[w] = 1; });
  function stem(w) { w = w.replace(/'s$/, ""); return (w.length > 4 && /[^s]s$/.test(w) && !/(ous|ics|us|is|as)$/.test(w)) ? w.slice(0, -1) : w; }
  function toks(s) { return (s.toLowerCase().match(/[a-z][a-z'\-]+/g) || []).map(function (w) { return w.replace(/^[-']+|[-']+$/g, ""); }).filter(Boolean); }
  function mkRe(parts, flags) { return new RegExp("\\b" + parts.map(function (p) { return reEsc(p) + "(?:s|es)?"; }).join("[\\s\\-]+") + "\\b", flags); }

  function sentencesOf(text) {
    var P = "\u0001", out = [];
    var t = text.replace(/\r/g, "").replace(/\b(e\.g|i\.e|etc|vs|approx|fig|dr|mr|ms|mrs)\./gi, function (m) { return m.replace(/\./g, P); }).replace(/(\d)\.(\d)/g, "$1" + P + "$2");
    t.split(/\n+/).forEach(function (line) {
      line = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "");
      (line.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) || []).forEach(function (p) { p = p.replace(new RegExp(P, "g"), ".").trim(); if (p.length > 1) out.push(p); });
    });
    return out;
  }

  var DEF = /^((?:a|an|the)\s+)?([A-Za-z][A-Za-z0-9\- ]{1,38}?)\s+(is|are|means|refers to)\s+((?:a|an|the)\s+)?(.{12,})$/i;
  var PARTICIPLE = /^(?:\w{3,}(?:ed|en)|called|made|set|held|kept|built|known|given|used|found|shown|then|also|now|often|usually|only|not|still|always|never|typically|mostly|rarely|just|really|very|more|less)\b/i;
  var BADSUBJ = /^(it|this|that|there|they|these|those|which|what|if|when|each|one|we|you|he|she|here|as|so|but|and|then)\b/i;

  function analyse(text) {
    var sents = sentencesOf(text).map(function (t, i) { return { t: t, i: i, w: (t.match(/[A-Za-z0-9'’\-]+/g) || []).length }; });
    var words = (text.match(/[A-Za-z0-9'’\-]+/g) || []).length;
    var uni = dict(), bi = dict();
    sents.forEach(function (s) {
      var tk = toks(s.t);
      tk.forEach(function (w, i) {
        if (w.length < 3 || STOP[w] || /[^e]ed$/.test(w) && w.length > 4) return;
        var k = stem(w), u = uni[k] || (uni[k] = { k: k, n: 0, forms: dict() });
        u.n++; u.forms[w] = (u.forms[w] || 0) + 1;
        var w2 = tk[i + 1];
        if (w2 && w2.length >= 3 && !STOP[w2]) {
          var bk = k + " " + stem(w2), b = bi[bk] || (bi[bk] = { k: bk, parts: [k, stem(w2)], n: 0, forms: dict() });
          b.n++; b.forms[w + " " + w2] = (b.forms[w + " " + w2] || 0) + 1;
        }
      });
    });
    function top(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0].replace(/'s$/, ""); }
    var bigs = Object.keys(bi).map(function (k) { return bi[k]; }).filter(function (b) { return b.n >= 2; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 4);
    var cover = dict();
    bigs.forEach(function (b) { b.parts.forEach(function (p) { cover[p] = (cover[p] || 0) + b.n; }); });
    var unis = Object.keys(uni).map(function (k) { return uni[k]; }).filter(function (u) { return u.n >= 2 && (u.n - (cover[u.k] || 0)) >= 2; });
    unis.sort(function (a, b) { return b.n - a.n || b.k.length - a.k.length; });
    var terms = bigs.map(function (b) { return { k: b.k, parts: b.parts, n: b.n, shown: top(b.forms) }; })
      .concat(unis.slice(0, 10 - bigs.length).map(function (u) { return { k: u.k, parts: [u.k], n: u.n, shown: top(u.forms) }; }));
    if (terms.length < 4) {
      Object.keys(uni).map(function (k) { return uni[k]; }).filter(function (u) { return u.n === 1 && u.k.length >= 7 && !terms.some(function (t) { return t.k === u.k; }); })
        .sort(function (a, b) { return b.k.length - a.k.length; }).slice(0, 6 - terms.length)
        .forEach(function (u) { terms.push({ k: u.k, parts: [u.k], n: 1, shown: top(u.forms) }); });
    }
    terms.forEach(function (t) { t.re = mkRe(t.parts, "gi"); t.rt = mkRe(t.parts, "i"); });
    sents.forEach(function (s) {
      s.terms = terms.filter(function (t) { return t.rt.test(s.t); });
      var raw = s.terms.reduce(function (a, t) { return a + t.n; }, 0);
      s.score = raw / Math.pow(Math.max(s.w, 5), 0.4) * (s.i === 0 ? 1.25 : 1) * (s.w > 40 ? 0.7 : 1) * (s.w < 6 ? 0.3 : 1);
    });

    var ranked = sents.filter(function (s) { return s.w >= 6; });
    if (!ranked.length) ranked = sents.slice();
    ranked = ranked.slice().sort(function (a, b) { return b.score - a.score; });

    function summary(k) { return ranked.slice(0, Math.max(1, Math.min(k, Math.ceil(ranked.length * 0.6)))).sort(function (a, b) { return a.i - b.i; }); }

    function clozes(limit) {
      var out = [], usedTerm = dict();
      ranked.forEach(function (s) {
        if (out.length >= limit || s.w < 6 || s.w > 40) return;
        var cand = s.terms.slice().sort(function (a, b) { return b.n - a.n; }).filter(function (t) { return !usedTerm[t.k]; })[0];
        if (!cand) return;
        var ans = "", count = 0;
        var blanked = esc(s.t).replace(mkRe(cand.parts.map(esc), "gi"), function (m) { count++; if (!ans) ans = m; return '<span class="blank" role="img" aria-label="blank"></span>'; });
        if (!ans || count > 2) return;
        usedTerm[cand.k] = 1;
        out.push({ s: s, term: cand, answer: ans, blanked: blanked });
      });
      return out;
    }

    var defs = [];
    sents.forEach(function (s) {
      if (defs.length >= 5) return;
      var m = DEF.exec(s.t.replace(/[.!?]+$/, ""));
      if (!m) return;
      var subj = m[2].trim(), pred = m[5].trim();
      if (subj.split(/\s+/).length > 5 || BADSUBJ.test(subj)) return;
      /* Passive sentences ("The oxygen is released as...") describe an event, not a definition. */
      if (PARTICIPLE.test(pred) || /\b\w{2,}ed\b/i.test(subj) && !/^(speed|feed|seed)$/i.test(subj)) return;
      var art = (m[1] || "").toLowerCase(), verb = m[3].toLowerCase(), q;
      if (!art && /^[A-Z][a-z]+(?: [a-z]+)*$/.test(subj) && !/^[A-Z][a-z]+$/.test(subj.split(" ")[0] === subj ? "" : subj)) subj = subj.charAt(0).toLowerCase() + subj.slice(1);
      if (verb === "means") q = "What does " + art + subj + " mean?";
      else if (verb === "refers to") q = "What does " + art + subj + " refer to?";
      else q = "What " + verb + " " + art + subj + "?";
      var ans = ((m[4] || "") + pred); ans = ans.charAt(0).toUpperCase() + ans.slice(1) + ".";
      defs.push({ id: "d" + hash(s.t), kind: "def", q: esc(q), a: ans, src: s });
    });
    var cards = defs.slice();
    var usedS = dict(); defs.forEach(function (d) { usedS[d.src.i] = 1; });
    clozes(12).forEach(function (c) {
      if (cards.length >= 12 || usedS[c.s.i]) return;
      cards.push({ id: "c" + hash(c.s.t), kind: "cloze", q: c.blanked, a: c.answer, full: c.s.t, term: c.term });
    });
    return { words: words, sents: sents, terms: terms, summary: summary, clozes: clozes, cards: cards };
  }

  function buildQuiz(a, seedKey, attempt) {
    var r = rng(hash(seedKey) + attempt * 7919), items = [];
    a.clozes(8).forEach(function (c) {
      var ans = c.answer, upper = /^[A-Z]/.test(ans), plural = /s$/i.test(ans), multi = c.term.parts.length > 1;
      var pool = a.terms.filter(function (t) { return t.k !== c.term.k; }).map(function (t) { return t.shown; });
      var pref = pool.filter(function (p) { return /s$/i.test(p) === plural && (p.indexOf(" ") > 0) === multi; });
      var rest = pool.filter(function (p) { return pref.indexOf(p) < 0; });
      var d = shuffle(pref, r).concat(shuffle(rest, r)).slice(0, 3).map(function (p) { return upper ? cap1(p) : p; });
      var opts = shuffle([ans].concat(d), r);
      if (opts.length < 2) return;
      items.push({ q: c.blanked, options: opts, correct: opts.indexOf(ans), full: esc(c.s.t).replace(mkRe(c.term.parts.map(esc), "gi"), function (m) { return "<mark>" + m + "</mark>"; }) });
    });
    return items;
  }

  window.NotelyEngine = { analyse: analyse, buildQuiz: buildQuiz, hash: hash, esc: esc, mkRe: mkRe, rng: rng, shuffle: shuffle };
})();

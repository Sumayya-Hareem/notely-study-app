/* Workspace: the notes list, the editor and the study panel (summary, flashcards, quiz). */
(function () {
  "use strict";
  var NL = window.NL, E = window.NotelyEngine, $ = NL.$, $$ = NL.$$, esc = NL.esc, hash = E.hash, mkRe = E.mkRe;

  /* To use a language model instead of the built-in engine, set LLM_PROVIDER to an async function.
     It receives the notes as a string and returns any of:
       { summary: [string], cards: [{ q, a }], quiz: [{ q, options: [string], answer: index, explain }] }
     Anything it leaves out falls back to the offline engine. See the README. */
  var LLM_PROVIDER = null;

  var ta = $("#notes"), back = $("#back"), panel = $("#panel"), titleEl = $("#title");
  var cur = null;                       // the open note
  var text = "", A = null, LLM = null, tab = "sum", sumLen = 5, focusKey = null;
  var queue = [], card = null, flipped = false, progress = NL.notes.progress();
  var quiz = { items: [], i: 0, picks: [], attempt: 0 };

  /* ---------- opening a set or a new note from the address ---------- */
  function setById(id) { return window.SETS.filter(function (s) { return s.id === id; })[0]; }
  function addSet(id) {
    var s = setById(id); if (!s) return null;
    return NL.notes.findFrom("set:" + id) || NL.notes.add({ title: s.title, text: s.text, from: "set:" + id });
  }
  (function boot() {
    var q = new URLSearchParams(location.search), want = null;
    if (!NL.store.get("notely-seeded", false)) { NL.store.set("notely-seeded", true); if (!NL.notes.list().length) want = addSet("neural-networks"); }
    if (q.get("set")) want = addSet(q.get("set")) || want;
    if (q.get("new")) want = NL.notes.add({ title: "Untitled notes", text: "" });
    if (want) NL.notes.setActive(want.id);
    if (q.toString()) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    if (!NL.notes.list().length) want = NL.notes.add({ title: "Untitled notes", text: "" }), NL.notes.setActive(want.id);
    var id = NL.notes.active(); cur = NL.notes.get(id) || NL.notes.list()[0]; NL.notes.setActive(cur.id);
  })();

  /* ---------- the notes list ---------- */
  var cache = {};
  function stats(n) {
    var k = hash(n.text); if (cache[n.id] && cache[n.id].k === k) return cache[n.id];
    var enough = (n.text.match(/[A-Za-z]{3,}/g) || []).length >= 25, a = enough ? E.analyse(n.text) : null;
    var cards = a ? a.cards : [], known = cards.filter(function (c) { return (progress[c.id] || 0) >= 2; }).length;
    var words = (n.text.match(/[A-Za-z0-9'’\-]+/g) || []).length;
    return (cache[n.id] = { k: k, words: words, cards: cards.length, known: known });
  }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "just now"; if (m < 60) return m + " min ago"; var h = Math.round(m / 60); if (h < 24) return h + " h ago";
    return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }
  function renderList() {
    var f = $("#find").value.trim().toLowerCase();
    var list = NL.notes.list().filter(function (n) { return !f || (n.title + " " + n.text).toLowerCase().indexOf(f) >= 0; });
    $("#nlist").innerHTML = list.map(function (n) {
      var s = stats(n), pct = s.cards ? Math.round(s.known / s.cards * 100) : 0;
      return '<li><button class="nitem" type="button" data-id="' + n.id + '" aria-current="' + (cur && n.id === cur.id) + '"><span class="nt">' + esc(n.title || "Untitled notes") + '</span><span class="nm">' + NL.plural(s.words, "word") + ", " + ago(n.updated) + '</span><span class="np" aria-hidden="true"><i style="width:' + pct + '%"></i></span></button></li>';
    }).join("");
    $("#rail-empty").hidden = list.length > 0;
    $$(".nitem").forEach(function (b) { b.addEventListener("click", function () { flush(); open(b.dataset.id); }); });
  }
  $("#find").addEventListener("input", renderList);

  var sel = $("#addset");
  window.SETS.forEach(function (s) { var o = document.createElement("option"); o.value = s.id; o.textContent = s.title; sel.appendChild(o); });
  sel.addEventListener("change", function () {
    if (!sel.value) return; flush();
    var had = !!NL.notes.findFrom("set:" + sel.value), n = addSet(sel.value); sel.value = "";
    open(n.id); NL.toast(had ? "That study set is already in your notes." : "Study set added to your notes.");
  });

  $("#new").addEventListener("click", function () { flush(); var n = NL.notes.add({ title: "Untitled notes", text: "" }); open(n.id); titleEl.focus(); });

  /* ---------- opening and saving a note ---------- */
  function open(id) {
    cur = NL.notes.get(id) || cur; NL.notes.setActive(cur.id);
    titleEl.value = cur.title === "Untitled notes" && !cur.text ? "" : cur.title; ta.value = cur.text; ta.scrollTop = 0;
    $("#saved").textContent = "";
    updateCount(); renderList(); run();
  }
  var saveT = null;
  function flush() { if (saveT) { clearTimeout(saveT); saveT = null; save(); } }
  function save() {
    saveT = null; if (!cur) return;
    var ok = !!NL.notes.update(cur.id, { title: titleEl.value.trim() || "Untitled notes", text: ta.value });
    cur = NL.notes.get(cur.id); cache = {};
    $("#saved").textContent = ok ? "Saved in this browser" : "Could not save. Browser storage is off.";
    renderList();
  }
  function queueSave() { clearTimeout(saveT); saveT = setTimeout(save, 450); $("#saved").textContent = "Saving"; }
  titleEl.addEventListener("input", queueSave);
  window.addEventListener("pagehide", flush);

  function updateCount() { var n = (ta.value.match(/[A-Za-z0-9'’\-]+/g) || []).length; $("#wc").textContent = NL.plural(n, "word"); }
  var timer = null;
  ta.addEventListener("input", function () { updateCount(); queueSave(); clearTimeout(timer); timer = setTimeout(run, 240); });
  ta.addEventListener("scroll", function () { back.scrollTop = ta.scrollTop; });

  $("#clear").addEventListener("click", function () { if (!ta.value) return; ta.value = ""; updateCount(); queueSave(); run(); ta.focus(); });
  $("#open-file").addEventListener("click", function () { $("#file").click(); });
  $("#file").addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = ""; if (!f) return;
    if (f.size > 300 * 1024) { NL.toast("That file is too large. Use a text file under 300 KB."); return; }
    var r = new FileReader();
    r.onload = function () { flush(); var n = NL.notes.add({ title: f.name.replace(/\.[^.]+$/, "") || "Imported notes", text: String(r.result) }); open(n.id); NL.toast("File opened as a new note."); };
    r.onerror = function () { NL.toast("That file could not be read."); };
    r.readAsText(f);
  });

  /* ---------- confirm dialog ---------- */
  function confirmBox(title, body, okText) {
    return new Promise(function (resolve) {
      var d = document.createElement("dialog"); d.setAttribute("aria-labelledby", "cf-t");
      d.innerHTML = '<div class="dlg-head"><h2 id="cf-t">' + esc(title) + '</h2></div><div class="dlg-body"><p>' + esc(body) + '</p></div><div class="dlg-foot"><button class="btn danger-fill" type="button" data-r="1">' + esc(okText) + '</button><button class="btn ghost" type="button" data-r="0" autofocus>Cancel</button></div>';
      document.body.appendChild(d);
      function done(v) { try { d.close(); } catch (e) {} d.remove(); resolve(v); }
      $$("button", d).forEach(function (b) { b.addEventListener("click", function () { done(b.dataset.r === "1"); }); });
      d.addEventListener("cancel", function (e) { e.preventDefault(); done(false); });
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
    });
  }
  $("#del").addEventListener("click", function () {
    confirmBox("Delete this note?", "“" + (cur.title || "Untitled notes") + "” will be removed from this browser. This cannot be undone.", "Delete note").then(function (ok) {
      if (!ok) return;
      clearTimeout(saveT); saveT = null; NL.notes.remove(cur.id);
      var rest = NL.notes.list(); if (!rest.length) rest = [NL.notes.add({ title: "Untitled notes", text: "" })];
      open(rest[0].id); NL.toast("Note deleted.");
    });
  });
  $("#wipe").addEventListener("click", function () {
    confirmBox("Delete everything?", "Every note and all flashcard progress in this browser will be removed. This cannot be undone.", "Delete everything").then(function (ok) {
      if (!ok) return;
      clearTimeout(saveT); saveT = null; NL.notes.clearAll(); NL.store.set("notely-seeded", true); progress = {}; cache = {};
      var n = NL.notes.add({ title: "Untitled notes", text: "" }); open(n.id); NL.toast("Everything was deleted.");
    });
  });

  /* ---------- highlights behind the text ---------- */
  function paintBack() {
    var html = esc(ta.value);
    if (A && A.terms.length) {
      var all = new RegExp(A.terms.map(function (t) { return "(" + mkRe(t.parts, "i").source + ")"; }).join("|"), "gi");
      html = html.replace(all, function (m) {
        var hit = A.terms.filter(function (t) { return t.rt.test(m); })[0], dim = focusKey && hit && hit.k !== focusKey;
        return "<mark" + (dim ? ' class="dim"' : "") + ">" + m + "</mark>";
      });
    }
    if (/\n$/.test(ta.value)) html += " ";
    back.innerHTML = html; back.scrollTop = ta.scrollTop;
  }

  /* ---------- run the engine ---------- */
  var runId = 0;
  function run() {
    var id = ++runId; text = ta.value; focusKey = null;
    A = (text.match(/[A-Za-z]{3,}/g) || []).length >= 25 ? E.analyse(text) : null; LLM = null;
    afterAnalysis();
    if (A && typeof LLM_PROVIDER === "function") {
      Promise.resolve(LLM_PROVIDER(text)).then(function (r) { if (id !== runId || !r) return; LLM = r; afterAnalysis(); }).catch(function () {});
    }
  }
  function cardsNow() {
    if (LLM && LLM.cards && LLM.cards.length) return LLM.cards.map(function (c) { return { id: "l" + hash(c.q), kind: "llm", q: esc(c.q), a: c.a }; });
    return A ? A.cards : [];
  }
  function box(id) { return progress[id] || 0; }
  function saveProgress() { NL.notes.saveProgress(progress); cache = {}; }
  function afterAnalysis() {
    paintBack();
    var cards = cardsNow();
    queue = cards.filter(function (c) { return box(c.id) < 2; }); card = queue[0] || null; flipped = false;
    quiz.attempt = 0; makeQuiz();
    $("#n-fc").textContent = cards.length || ""; $("#n-qz").textContent = quiz.items.length || "";
    $("#mode").textContent = typeof LLM_PROVIDER === "function" ? "A language model helps write the summary, cards and quiz." : "Runs in your browser. Your notes are never sent anywhere.";
    render();
  }
  function makeQuiz() {
    var items = [];
    if (LLM && LLM.quiz && LLM.quiz.length) items = LLM.quiz.map(function (q) { return { q: esc(q.q), options: q.options.map(String), correct: q.answer, full: esc(q.explain || "") }; });
    else if (A) items = E.buildQuiz(A, text, quiz.attempt);
    quiz.items = items; quiz.i = 0; quiz.picks = [];
  }

  /* ---------- tabs ---------- */
  var tabBtns = $$(".tab");
  tabBtns.forEach(function (b, i) {
    b.addEventListener("click", function () { setTab(b.dataset.tab, false); });
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
      e.preventDefault(); setTab(tabBtns[(i + d + tabBtns.length) % tabBtns.length].dataset.tab, true);
    });
  });
  function setTab(t, focus) {
    tab = t;
    tabBtns.forEach(function (b) { var on = b.dataset.tab === t; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute("aria-labelledby", b.id); if (focus) b.focus(); } });
    render();
  }
  function render() {
    if (!A) {
      panel.innerHTML = '<div class="empty"><h2>Add some notes to begin</h2><p>Write or paste at least a few sentences (about 25 words), or add one of the ready-made study sets.</p><button class="btn" id="useSet" type="button">Add a study set</button></div>';
      $("#useSet").addEventListener("click", function () { sel.focus(); }); return;
    }
    if (tab === "sum") renderSum(); else if (tab === "fc") renderFc(); else renderQz();
  }

  /* ---------- summary ---------- */
  function renderSum() {
    var list = LLM && LLM.summary && LLM.summary.length ? LLM.summary : A.summary(sumLen).map(function (s) { return s.t; });
    var sw = list.join(" ").split(/\s+/).length, pct = Math.max(1, Math.round(sw / Math.max(1, A.words) * 100)), mins = Math.max(1, Math.round(A.words / 200));
    panel.innerHTML = "<h2>Summary</h2>" +
      '<div class="seg" role="radiogroup" aria-label="Summary length">' + [[3, "Short"], [5, "Medium"], [7, "Long"]].map(function (o) { return '<button type="button" role="radio" aria-checked="' + (sumLen === o[0]) + '" data-len="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<ul class="sum">' + list.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
      '<p class="facts">Your notes have ' + A.words + " words in " + A.sents.length + " sentences, about " + NL.plural(mins, "minute") + " to read. This summary is " + pct + "% of that.</p>" +
      '<div class="row"><button class="btn sm" id="copy" type="button">Copy summary</button><p class="msg" id="cmsg" role="status"></p></div>' +
      '<h3 class="sub">Key terms</h3><p class="msg" style="margin-bottom:10px">Select a term to find it in your notes.</p><ul class="chips">' +
      A.terms.map(function (t) { return '<li><button class="chip" type="button" aria-pressed="' + (focusKey === t.k) + '" data-k="' + esc(t.k) + '">' + esc(t.shown) + " <small>" + t.n + "×</small></button></li>"; }).join("") + "</ul>";
    $$("[data-len]", panel).forEach(function (b) { b.addEventListener("click", function () { sumLen = +b.dataset.len; renderSum(); $('[data-len="' + sumLen + '"]', panel).focus(); }); });
    $$(".chip", panel).forEach(function (b) {
      b.addEventListener("click", function () {
        focusKey = focusKey === b.dataset.k ? null : b.dataset.k; paintBack();
        $$(".chip", panel).forEach(function (c) { c.setAttribute("aria-pressed", String(c.dataset.k === focusKey)); });
        if (focusKey) { var m = $(".back mark:not(.dim)"); if (m) { ta.scrollTop = Math.max(0, m.offsetTop - 60); back.scrollTop = ta.scrollTop; } }
      });
    });
    $("#copy", panel).addEventListener("click", function () {
      var out = list.join("\n"), m = $("#cmsg", panel);
      function ok() { m.textContent = "Copied."; } function no() { m.textContent = "Copy is blocked here. Select the text and copy it."; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out).then(ok, function () { legacy(out) ? ok() : no(); }); else legacy(out) ? ok() : no();
    });
  }
  function legacy(s) { try { var t = document.createElement("textarea"); t.value = s; t.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(t); t.select(); var ok = document.execCommand("copy"); t.remove(); return ok; } catch (e) { return false; } }

  /* ---------- flashcards ---------- */
  function renderFc() {
    var cards = cardsNow(), known = cards.filter(function (c) { return box(c.id) >= 2; }).length;
    if (!cards.length) { panel.innerHTML = '<h2>Flashcards</h2><p class="lead2">These notes do not have enough clear definitions or repeated terms to make cards. Add a few more sentences.</p>'; return; }
    var head = "<h2>Flashcards</h2>" + '<div class="meta"><span>' + (card ? queue.length + " left in this round" : "Round complete") + "</span><span>Known " + known + " of " + cards.length + '</span></div><div class="bar" role="progressbar" aria-label="Cards known" aria-valuemin="0" aria-valuemax="' + cards.length + '" aria-valuenow="' + known + '"><i style="width:' + Math.round(known / cards.length * 100) + '%"></i></div>';
    if (!card) {
      var all = known === cards.length;
      panel.innerHTML = head + '<div class="empty"><p class="score">' + (all ? "All cards known" : "Round complete") + "</p><p>" + (all ? "You got every card right twice. Reset your progress to practise again." : "Cards you have not yet got right twice come back in the next round.") + '</p><div class="row" style="justify-content:center">' + (all ? "" : '<button class="btn" id="again-round" type="button">Start another round</button>') + '<button class="btn ghost" id="reset" type="button">Reset progress</button></div></div>';
      var ar = $("#again-round", panel); if (ar) ar.addEventListener("click", function () { queue = cards.filter(function (c) { return box(c.id) < 2; }); card = queue[0] || null; flipped = false; renderFc(); });
      $("#reset", panel).addEventListener("click", function () { cards.forEach(function (c) { delete progress[c.id]; }); saveProgress(); renderList(); queue = cards.slice(); card = queue[0]; flipped = false; renderFc(); });
      return;
    }
    var front = card.kind === "cloze" ? "Fill in the blank" : "Question";
    panel.innerHTML = head + '<button class="idx" id="idx" type="button" aria-live="polite">' +
      (flipped ? '<span class="cap">Answer</span><span class="txt">' + esc(card.a) + "</span>" + (card.kind === "cloze" ? '<span class="sub2">' + esc(card.full) + "</span>" : "")
               : '<span class="cap">' + front + '</span><span class="txt">' + card.q + '</span><span class="hint">Select the card, or press Space, to turn it over.</span>') +
      '</button><div class="acts"><button class="btn ghost" id="again" type="button"' + (flipped ? "" : " disabled") + '>Again</button><button class="btn" id="got" type="button"' + (flipped ? "" : " disabled") + ">Got it</button></div>" +
      '<p class="msg" style="margin-top:12px">A card counts as known once you get it right in two rounds. Miss it and it comes straight back.</p>';
    var idx = $("#idx", panel);
    idx.addEventListener("click", function () {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { flipped = !flipped; renderFc(); $("#idx", panel).focus(); return; }
      idx.classList.add("turn"); setTimeout(function () { flipped = !flipped; renderFc(); $("#idx", panel).focus(); }, 140);
    });
    function next(good) {
      if (!flipped) return;
      var c = queue.shift();
      if (good) progress[c.id] = Math.min(3, box(c.id) + 1); else { progress[c.id] = 0; queue.push(c); }
      saveProgress(); renderList(); card = queue[0] || null; flipped = false; renderFc(); var i2 = $("#idx", panel); if (i2) i2.focus();
    }
    $("#again", panel).addEventListener("click", function () { next(false); });
    $("#got", panel).addEventListener("click", function () { next(true); });
  }

  /* ---------- quiz ---------- */
  function rightCount() { return quiz.picks.filter(function (p, i) { return p === quiz.items[i].correct; }).length; }
  function renderQz() {
    if (quiz.items.length < 3 && !(LLM && LLM.quiz)) { panel.innerHTML = '<h2>Quiz</h2><p class="lead2">A quiz needs at least three sentences that each hold one of your key terms. Add a few more notes and try again.</p>'; return; }
    var n = quiz.items.length;
    if (quiz.i >= n) {
      var score = rightCount();
      panel.innerHTML = "<h2>Quiz</h2>" + '<p class="score">' + score + " of " + n + '</p><p class="lead2">' + (score === n ? "Perfect. Every answer was right." : score >= n / 2 ? "A solid start. Look at what you missed below." : "Worth another pass through the summary and flashcards.") + "</p>" +
        '<ul class="rev">' + quiz.items.map(function (q, i) { var ok = quiz.picks[i] === q.correct; return "<li><b>" + (ok ? "Correct" : "Missed") + ". Answer: " + esc(q.options[q.correct]) + "</b>" + q.full + "</li>"; }).join("") + "</ul>" +
        '<div class="row" style="margin-top:18px"><button class="btn" id="retry" type="button">Try a new quiz</button></div>';
      $("#retry", panel).addEventListener("click", function () { quiz.attempt++; makeQuiz(); renderQz(); $(".opt", panel) && $(".opt", panel).focus(); });
      return;
    }
    var q = quiz.items[quiz.i], picked = quiz.picks[quiz.i], answered = picked !== undefined;
    panel.innerHTML = "<h2>Quiz</h2>" + '<div class="meta"><span>Question ' + (quiz.i + 1) + " of " + n + "</span><span>" + rightCount() + ' right so far</span></div><div class="bar"><i style="width:' + Math.round(quiz.i / n * 100) + '%"></i></div>' +
      '<div class="idx" style="min-height:190px"><span class="cap">Which term fits the blank?</span><span class="txt" style="font-size:1.2rem">' + q.q + "</span></div>" +
      '<ul class="opts">' + q.options.map(function (o, i) { var cls = answered ? (i === q.correct ? " right" : i === picked ? " wrong" : "") : ""; return '<li><button class="opt' + cls + '" type="button" data-i="' + i + '"' + (answered ? " disabled" : "") + '><span class="k">' + "ABCD".charAt(i) + "</span>" + esc(o) + "</button></li>"; }).join("") + "</ul>" +
      (answered ? '<p class="fb ' + (picked === q.correct ? "ok" : "no") + '" role="status">' + (picked === q.correct ? "Correct." : "Not quite. The answer is " + esc(q.options[q.correct]) + ".") + '</p><p class="sub2" style="margin:10px 0 0;font:400 1rem/1.55 var(--serif);color:var(--muted)">' + q.full + '</p><div class="row" style="margin-top:16px"><button class="btn" id="nextq" type="button">' + (quiz.i + 1 < n ? "Next question" : "See results") + "</button></div>" : "");
    $$(".opt", panel).forEach(function (b) { b.addEventListener("click", function () { quiz.picks[quiz.i] = +b.dataset.i; renderQz(); var nb = $("#nextq", panel); if (nb) nb.focus(); }); });
    var nx = $("#nextq", panel); if (nx) nx.addEventListener("click", function () { quiz.i++; renderQz(); var f = $(".opt, #retry", panel); if (f) f.focus(); });
  }

  /* ---------- start ---------- */
  open(cur.id);
})();

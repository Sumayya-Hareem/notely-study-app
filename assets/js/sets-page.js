(function () {
  "use strict";
  var NL = window.NL, E = window.NotelyEngine, $ = NL.$, esc = NL.esc;
  var SETS = window.SETS.map(function (s) { var a = E.analyse(s.text); return Object.assign({ a: a, cards: a.cards.length, quiz: E.buildQuiz(a, s.text, 0).length, words: a.words }, s); });
  var subjects = ["All"].concat(SETS.map(function (s) { return s.subject; }).filter(function (v, i, l) { return l.indexOf(v) === i; }));
  var subject = "All", query = "", last = null;

  $("#subj").innerHTML = subjects.map(function (s) { return '<button type="button" class="chip" aria-pressed="' + (s === "All") + '" data-s="' + s + '">' + s + "</button>"; }).join("");
  Array.prototype.forEach.call(document.querySelectorAll("#subj .chip"), function (b) {
    b.addEventListener("click", function () { subject = b.dataset.s; Array.prototype.forEach.call(document.querySelectorAll("#subj .chip"), function (c) { c.setAttribute("aria-pressed", String(c.dataset.s === subject)); }); draw(); });
  });
  $("#q").addEventListener("input", function () { query = this.value.trim().toLowerCase(); draw(); });
  $("#reset").addEventListener("click", function () { subject = "All"; query = ""; $("#q").value = ""; Array.prototype.forEach.call(document.querySelectorAll("#subj .chip"), function (c) { c.setAttribute("aria-pressed", String(c.dataset.s === "All")); }); draw(); });

  function draw() {
    var list = SETS.filter(function (s) { return (subject === "All" || s.subject === subject) && (!query || (s.title + " " + s.blurb + " " + s.subject + " " + s.text).toLowerCase().indexOf(query) >= 0); });
    $("#count").textContent = NL.plural(list.length, "set") + (subject !== "All" ? " in " + subject : "");
    $("#none").hidden = list.length > 0; $("#grid").hidden = list.length === 0;
    $("#grid").innerHTML = list.map(function (s) {
      return '<article class="set"><a class="set-img ph" href="workspace.html?set=' + s.id + '" tabindex="-1" aria-hidden="true">' + NL.img(s.photo) + "</a>" +
        '<div class="set-body"><p class="set-sub">' + s.subject + ", " + s.level.toLowerCase() + "</p>" +
        '<h2><a href="workspace.html?set=' + s.id + '">' + esc(s.title) + "</a></h2><p class=\"set-blurb\">" + esc(s.blurb) + "</p>" +
        '<dl class="set-stats"><div><dt>Words</dt><dd>' + s.words + "</dd></div><div><dt>Cards</dt><dd>" + s.cards + "</dd></div><div><dt>Quiz</dt><dd>" + s.quiz + "</dd></div></dl>" +
        '<div class="set-act"><a class="btn sm" href="workspace.html?set=' + s.id + '">Study this set</a><button class="btn ghost sm" type="button" data-pv="' + s.id + '">Preview notes</button></div></div></article>';
    }).join("") + (list.length ? '<article class="set own"><div class="set-body"><h2>Have your own notes?</h2><p class="set-blurb">Paste them into a blank note. You get the same summary, flashcards and quiz.</p><div class="set-act"><a class="btn sm" href="workspace.html?new=1">Start a blank note</a></div></div></article>' : "");
    Array.prototype.forEach.call(document.querySelectorAll("[data-pv]"), function (b) { b.addEventListener("click", function () { preview(b.dataset.pv, b); }); });
  }

  /* ---------- preview dialog ---------- */
  var dlg = $("#pv");
  function preview(id, from) {
    var s = SETS.filter(function (x) { return x.id === id; })[0]; last = from;
    var html = esc(s.text);
    if (s.a.terms.length) {
      var all = new RegExp(s.a.terms.map(function (t) { return "(" + E.mkRe(t.parts, "i").source + ")"; }).join("|"), "gi");
      html = html.replace(all, function (m) { return '<span class="mk">' + m + "</span>"; });
    }
    $("#pv-t").textContent = s.title;
    $("#pv-body").innerHTML = '<div class="pv-text">' + html.split(/\n\n/).map(function (p) { return "<p>" + p + "</p>"; }).join("") + '</div><h3 class="sub">Key terms found</h3><ul class="chips">' +
      s.a.terms.map(function (t) { return '<li class="chip">' + esc(t.shown) + " <small>" + t.n + "×</small></li>"; }).join("") + "</ul>";
    $("#pv-go").href = "workspace.html?set=" + s.id;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    $("#pv-body").scrollTop = 0;
  }
  function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); if (last) last.focus(); }
  $("#pv-x").addEventListener("click", close); $("#pv-close").addEventListener("click", close);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
  draw();
})();

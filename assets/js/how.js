(function () {
  "use strict";
  var NL = window.NL, E = window.NotelyEngine, $ = NL.$, esc = NL.esc;
  var ta = $("#insp-text"), out = $("#insp-out"), t;
  ta.value = "Gradient descent is an algorithm that nudges each weight in the direction that lowers the loss. The learning rate controls how big each nudge is. If the learning rate is too high, the loss can bounce around and never settle. If the learning rate is too low, training becomes very slow. A loss function measures how far a prediction is from the correct answer.";
  function run() {
    var text = ta.value;
    if ((text.match(/[A-Za-z]{3,}/g) || []).length < 25) { out.innerHTML = '<p class="msg" style="margin-top:14px">Add a few more sentences (at least 25 words) to see the result.</p>'; return; }
    var a = E.analyse(text), kept = {}; a.summary(2).forEach(function (s) { kept[s.i] = 1; });
    var max = Math.max.apply(null, a.sents.map(function (s) { return s.score; })) || 1;
    out.innerHTML =
      '<h3 class="sub">1. Key terms</h3><ul class="chips">' + a.terms.map(function (x) { return '<li class="chip">' + esc(x.shown) + " <small>" + x.n + "×</small></li>"; }).join("") + "</ul>" +
      '<h3 class="sub">2. Sentence scores</h3><ul class="scores">' + a.sents.map(function (s) {
        return '<li' + (kept[s.i] ? ' class="kept"' : "") + '><span class="sc-bar" aria-hidden="true"><i style="width:' + Math.round(s.score / max * 100) + '%"></i></span><span class="sc-txt">' + esc(s.t) + '</span><span class="sc-n">' + (kept[s.i] ? "Kept in a two-sentence summary. " : "") + "Score " + s.score.toFixed(2) + "</span></li>";
      }).join("") + "</ul>" +
      '<h3 class="sub">3. First cards</h3><ul class="mini-cards">' + a.cards.slice(0, 2).map(function (c) { return "<li><i>" + (c.kind === 'cloze' ? "Fill in the blank" : "Question") + "</i><b>" + c.q + "</b><span>Answer: " + esc(c.a) + "</span></li>"; }).join("") + "</ul>";
  }
  ta.addEventListener("input", function () { clearTimeout(t); t = setTimeout(run, 200); });
  run();
})();

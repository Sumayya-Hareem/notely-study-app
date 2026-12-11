(function () {
  "use strict";
  var NL = window.NL, E = window.NotelyEngine, $ = NL.$;
  var SEED = window.SETS.filter(function (s) { return s.id === "photosynthesis"; })[0].text.split("\n\n").slice(0, 2).join("\n\n");

  /* ---------- try it ---------- */
  var ta = $("#try-text"), out = $("#try-out"), cnt = $("#try-count"), timer;
  ta.value = SEED;
  function words(t) { return (t.match(/[A-Za-z0-9'’\-]+/g) || []).length; }
  function run() {
    var t = ta.value, n = words(t);
    cnt.textContent = NL.plural(n, "word");
    if ((t.match(/[A-Za-z]{3,}/g) || []).length < 25) { out.innerHTML = '<p class="msg">Add a few more sentences (at least 25 words) and the key terms will appear here.</p>'; return; }
    var a = E.analyse(t), one = a.summary(1)[0];
    out.innerHTML = "<h3>Key terms</h3>" +
      '<ul class="chips">' + a.terms.slice(0, 8).map(function (x) { return '<li class="chip">' + NL.esc(x.shown) + " <small>" + x.n + "×</small></li>"; }).join("") + "</ul>" +
      (one ? '<p class="one"><b>In one sentence:</b> ' + NL.esc(one.t) + "</p>" : "");
  }
  ta.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 200); });
  $("#try-go").addEventListener("click", function () {
    var t = ta.value.trim();
    if (!t) { NL.toast("Type or paste some notes first."); ta.focus(); return; }
    var n = NL.notes.add({ title: "Notes from the home page", text: t }); NL.notes.setActive(n.id);
    location.href = "workspace.html";
  });
  run();

  /* ---------- study set tiles ---------- */
  var pick = ["photosynthesis", "supply-demand", "mughal-empire"];
  $("#st-grid").innerHTML = pick.map(function (id) {
    var s = window.SETS.filter(function (x) { return x.id === id; })[0], a = E.analyse(s.text);
    return '<a class="st-card" href="workspace.html?set=' + s.id + '"><div class="ph">' + NL.img(s.photo) + "</div><h3>" + NL.esc(s.title) + '</h3><div class="st-meta"><span>' + s.subject + "</span><span>" + NL.plural(a.cards.length, "card") + "</span><span>" + a.words + " words</span></div></a>";
  }).join("");
})();

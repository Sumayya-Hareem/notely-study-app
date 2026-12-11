(function () {
  "use strict";
  var NL = window.NL, $ = NL.$, $$ = NL.$$;
  /* ---------- billing toggle ---------- */
  var MONTH = 900, YEAR = 7200;
  function fmt(n) { return "Rs " + n.toLocaleString("en-US"); }
  $$(".bill [data-b]").forEach(function (b) {
    b.addEventListener("click", function () {
      var y = b.dataset.b === "y";
      $$(".bill [data-b]").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      $("#plus-price").textContent = fmt(y ? YEAR / 12 : MONTH);
      $("#plus-per").textContent = "a month";
      $("#plus-sub").textContent = y ? "Billed as " + fmt(YEAR) + " a year. Cancel any time." : "Billed monthly. Cancel any time.";
      $("#save-msg").textContent = y ? "You save " + fmt(MONTH * 12 - YEAR) + " a year." : "Pay yearly and save a third.";
    });
  });

  /* ---------- comparison table ---------- */
  var ROWS = [
    ["Notes and study sets", 1, 1, 1], ["Summary, flashcards and quiz", 1, 1, 1], ["Highlighted key terms", 1, 1, 1], ["Open text and Markdown files", 1, 1, 1],
    ["Sync across devices", 0, 1, 1], ["Export to PDF and Anki", 0, 1, 1], ["Study reminders", 0, 1, 1], ["Language-model summaries", 0, 1, 1],
    ["Share a set with a class", 0, 0, 1], ["Class progress overview", 0, 0, 1]
  ];
  var yes = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="#157347" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sr">Included</span>';
  var no = '<span aria-hidden="true" class="dash">&ndash;</span><span class="sr">Not included</span>';
  $("#cmp-body").innerHTML = ROWS.map(function (r) { return '<tr><th scope="row">' + r[0] + "</th>" + [1, 2, 3].map(function (i) { return "<td>" + (r[i] ? yes : no) + "</td>"; }).join("") + "</tr>"; }).join("");

  /* ---------- waitlist dialog ---------- */
  var dlg = $("#wl"), form = $("#wl-form"), email = $("#email"), fld = $("#f-email"), last = null;
  function show() { last = document.activeElement; $("#wl-ok").hidden = true; fld.classList.remove("bad"); $("#wl-send").hidden = false; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); email.focus(); }
  function hide() { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); if (last) last.focus(); }
  $("#join").addEventListener("click", show);
  $("#wl-x").addEventListener("click", hide); $("#wl-close").addEventListener("click", hide);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) hide(); });
  email.addEventListener("input", function () { fld.classList.remove("bad"); email.removeAttribute("aria-invalid"); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { fld.classList.add("bad"); email.setAttribute("aria-invalid", "true"); email.setAttribute("aria-describedby", "e-email"); email.focus(); return; }
    var l = NL.store.get("notely-waitlist", []); if (l.indexOf(v) < 0) l.push(v); NL.store.set("notely-waitlist", l);
    var ok = $("#wl-ok"); ok.textContent = "You are on the list. We will write to " + v + " when Plus opens."; ok.hidden = false; $("#wl-send").hidden = true; email.value = "";
  });
})();
